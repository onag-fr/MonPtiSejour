/**
 * Anonymisation (V0.3.6.0, AB13, ADR-064) : traitement idempotent et reprenable, exécuté par la
 * planification (à chaque tour, après la sauvegarde quotidienne) et après toute restauration ou
 * import, avant la levée de la maintenance ; anonymisation anticipée d'une réservation sur
 * demande d'un voyageur (décision D4). Chaque réservation est écrite séparément, avec son ETag et
 * le marqueur SCHEDULE_VERSION (ADR-018) : une interruption laisse les réservations déjà traitées
 * anonymisées, les autres le seront au tour suivant. Journaux : nombres seuls (AB09).
 */
import { PROPERTY_TIME_ZONE, wallClock } from '@monptisejour/shared/clock';
import type { Booking } from '@monptisejour/shared/domain';
import { type ConfigurationRepository, NotInitializedError } from '../configuration/repository';
import type { Logger } from '../logger';
import type { StoredReservation } from '../planning/model';
import { type PlanningRepository, ScheduleConflictError } from '../planning/repository';
import { HttpProblem } from '../problem';
import { Mutex } from '../storage/mutex';
import { anonymizeBooking, isDue, needsAnonymization } from './anonymize';

/** Tentatives par réservation quand le planning change entre la lecture et l'écriture. */
export const MAX_ANONYMIZE_ATTEMPTS = 3;

export type PrivacyServiceOptions = {
  planning: PlanningRepository;
  configuration: ConfigurationRepository;
  logger: Logger;
  now?: () => Date;
};

export class PrivacyService {
  private readonly mutex = new Mutex();
  private readonly now: () => Date;

  constructor(private readonly o: PrivacyServiceOptions) {
    this.now = o.now ?? (() => new Date());
  }

  /** Écrit la réservation anonymisée ; false si elle a changé entre-temps (relecture). */
  private async write(current: StoredReservation): Promise<number | null> {
    const base = await this.o.planning.read();
    const fresh = base.reservations.find((r) => r.booking.id === current.booking.id);
    if (!fresh) return null;
    if (fresh.etag !== current.etag) return null;
    const at = this.now().toISOString();
    const revision = fresh.revision + 1;
    await this.o.planning.commit({
      base,
      put: {
        record: {
          booking: anonymizeBooking(fresh.booking),
          revision,
          createdAt: fresh.createdAt,
          updatedAt: at,
          anonymizedAt: at,
        },
        etag: fresh.etag,
      },
      // Checklist de préparation supprimée avec l'anonymisation (P11, V0.9.2.0) : les tâches
      // spécifiques sont du texte libre.
      dropChecklist: base.checklists
        .filter((c) => c.checklist.reservationId === fresh.booking.id)
        .map((c) => ({ reservationId: c.checklist.reservationId, etag: c.etag }))[0],
      updatedAt: at,
    });
    return revision;
  }

  /**
   * Anonymise les réservations dont le délai est écoulé ; renvoie leur nombre. Sans effet en
   * maintenance, sauf pendant une restauration (`duringRestore`).
   */
  run({ duringRestore = false } = {}): Promise<number> {
    return this.mutex.run(async () => {
      const config = await this.o.configuration.read();
      if (config.system.maintenance && !duringRestore) return 0;
      const today = wallClock(this.now(), PROPERTY_TIME_ZONE).date;
      const due = (await this.o.planning.read()).reservations.filter(
        (r) => isDue(r.booking, today) && needsAnonymization(r.booking),
      );
      let count = 0;
      for (const r of due) {
        let current: StoredReservation | undefined = r;
        for (let attempt = 1; current && attempt <= MAX_ANONYMIZE_ATTEMPTS; attempt++) {
          try {
            if ((await this.write(current)) !== null) {
              count++;
              break;
            }
          } catch (err) {
            if (!(err instanceof ScheduleConflictError)) throw err;
          }
          // Modifiée entre-temps : relue et revérifiée.
          current = (await this.o.planning.read()).reservations.find(
            (x) => x.booking.id === r.booking.id && needsAnonymization(x.booking),
          );
        }
      }
      if (count || due.length)
        this.o.logger.info('anonymization_completed', {
          anonymized: count,
          due: due.length,
          duringRestore,
        });
      return count;
    });
  }

  /**
   * Anonymisation anticipée d'une réservation (droit des personnes, D4), avec sa révision en
   * If-Match ; mêmes règles, quel que soit le délai.
   */
  anonymizeNow(id: string, expected: number): Promise<{ version: number; reservation: Booking }> {
    return this.mutex.run(async () => {
      let config;
      try {
        config = await this.o.configuration.read();
      } catch (err) {
        if (err instanceof NotInitializedError) throw new HttpProblem(503, 'SERVICE_UNAVAILABLE');
        throw err;
      }
      if (config.system.maintenance) throw new HttpProblem(503, 'MAINTENANCE');
      const current = (await this.o.planning.read()).reservations.find((r) => r.booking.id === id);
      if (!current) throw new HttpProblem(404, 'NOT_FOUND');
      if (current.revision !== expected) throw new HttpProblem(412, 'PRECONDITION_FAILED');
      if (!needsAnonymization(current.booking))
        return { version: current.revision, reservation: current.booking };
      let revision: number | null;
      try {
        revision = await this.write(current);
      } catch (err) {
        if (!(err instanceof ScheduleConflictError)) throw err;
        revision = null;
      }
      if (revision === null) throw new HttpProblem(409, 'CONCURRENT_MODIFICATION');
      return { version: revision, reservation: anonymizeBooking(current.booking) };
    });
  }
}
