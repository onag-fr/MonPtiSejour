/**
 * Service des réservations (V0.3.4.0, ROADMAP.md) : lecture, filtres, création, modification et
 * suppression définitive (AB02). Toute écriture : mutex du processus, refus en maintenance (503,
 * ADR-068), comparaison de la révision fournie par le client (412), validation par les fonctions
 * de `shared` (AB06 : bookingErrors, saveIssues, checks, AUD-14 compris), puis transaction avec le
 * marqueur SCHEDULE_VERSION (ADR-018) ; si le planning a changé entre-temps (autre processus), la
 * lecture et la validation sont refaites (trois tentatives au plus).
 *
 * Après l'écriture, la configuration est relue : une plateforme ou une option référencée qui a été
 * supprimée entre-temps repasse à l'état Désactivée (seconde moitié du mécanisme complémentaire de
 * la suppression logique, AB19, ADR-067 ; la première est dans le service de configuration).
 */
import { PROPERTY_TIME_ZONE, wallClock } from '@monptisejour/shared/clock';
import {
  type Booking,
  checks,
  endOf,
  rotationMinutes,
  type SaveIssue,
  saveIssues,
  startOf,
  status,
} from '@monptisejour/shared/domain';
import { MAX_PAYMENTS } from '@monptisejour/shared/limits';
import type { Settings } from '@monptisejour/shared/settings';
import { bookingErrors, pickBooking, summarize } from '@monptisejour/shared/validation';
import {
  type ConfigurationSnapshot,
  toPlatformConfig,
  toOption,
  toSettings,
} from '../configuration/model';
import {
  type ConfigurationRepository,
  NotInitializedError,
  VersionConflictError,
} from '../configuration/repository';
import type {
  ReservationCreate,
  ReservationFields,
  ReservationQuery,
  ReservationWarning,
} from '../contracts';
import { HttpProblem } from '../problem';
import { Mutex } from '../storage/mutex';
import { EntityValidationError } from '../storage/partitionStore';
import type { StoredReservation } from './model';
import {
  type PlanningRepository,
  type PlanningSnapshot,
  ScheduleConflictError,
} from './repository';

/** Versements au plus par réservation (AB21), commun avec la saisie de l'interface (V0.4.3.0). */
export { MAX_PAYMENTS };
/** Tentatives d'écriture quand le planning change entre la lecture et la transaction. */
export const MAX_WRITE_ATTEMPTS = 3;

const ISSUE_MESSAGES: Record<Exclude<SaveIssue, 'dates' | 'guests'>, string> = {
  options: 'Option inconnue ou indisponible.',
  vehicles: 'Nombre de véhicules supérieur au maximum.',
  name: 'Nom du voyageur obligatoire.',
  platform: 'Plateforme inconnue ou indisponible.',
};

const STATUS: Record<NonNullable<ReservationQuery['status']>, ReturnType<typeof status>> = {
  upcoming: 'future',
  current: 'current',
  past: 'past',
};

export type ReservationServiceOptions = {
  planning: PlanningRepository;
  configuration: ConfigurationRepository;
  now?: () => Date;
};

export type ReservationResult = {
  version: number;
  reservation: Booking;
  warnings: ReservationWarning[];
};

/**
 * Paramètres de validation : plateformes et options supprimées comprises, comme inactives. Une
 * réservation existante qui en référence une reste modifiable ; aucune nouvelle référence n'est
 * possible (règle « active ou déjà utilisée » de `shared`).
 */
export function validationSettings(s: ConfigurationSnapshot): Settings {
  return {
    ...toSettings(s.settings, [], []),
    platforms: s.platforms.map(toPlatformConfig),
    options: s.options.map(toOption),
  };
}

/** Avertissements non bloquants : rotation le même jour plus courte que le temps de préparation. */
export function preparationWarnings(
  r: Booking,
  all: Booking[],
  prep: number,
): ReservationWarning[] {
  const warnings: ReservationWarning[] = [];
  for (const other of all) {
    if (other.id === r.id) continue;
    const minutes =
      other.end === r.start
        ? rotationMinutes(other, r)
        : r.end === other.start
          ? rotationMinutes(r, other)
          : -1;
    if (minutes >= 0 && minutes < prep)
      warnings.push({ code: 'PREPARATION_TIME', reservationId: other.id, minutes });
  }
  return warnings;
}

export class ReservationService {
  private readonly mutex = new Mutex();
  private readonly now: () => Date;

  constructor(private readonly o: ReservationServiceOptions) {
    this.now = o.now ?? (() => new Date());
  }

  private async snapshots(): Promise<{
    config: ConfigurationSnapshot;
    planning: PlanningSnapshot;
  }> {
    try {
      return { config: await this.o.configuration.read(), planning: await this.o.planning.read() };
    } catch (err) {
      if (err instanceof NotInitializedError) throw new HttpProblem(503, 'SERVICE_UNAVAILABLE');
      throw err;
    }
  }

  /** Réservations filtrées, par date et heure d'arrivée. */
  async list(q: ReservationQuery) {
    const { planning } = await this.snapshots();
    const clock = wallClock(this.now(), PROPERTY_TIME_ZONE);
    const now = `${clock.date}T${clock.time}`;
    return planning.reservations
      .filter(
        ({ booking: b }) =>
          (!q.status || status(b, now) === STATUS[q.status]) &&
          (!q.to || b.start <= q.to) &&
          (!q.from || b.end >= q.from) &&
          (!q.platformId || b.platform === q.platformId),
      )
      .sort((a, b) => startOf(a.booking).localeCompare(startOf(b.booking)))
      .map((r) => ({ version: r.revision, reservation: r.booking }));
  }

  async get(id: string) {
    const { planning } = await this.snapshots();
    const found = planning.reservations.find((r) => r.booking.id === id);
    if (!found) throw new HttpProblem(404, 'NOT_FOUND');
    return { version: found.revision, reservation: found.booking };
  }

  create(input: ReservationCreate): Promise<ReservationResult> {
    const { id, ...fields } = input;
    return this.write(id, null, fields);
  }

  update(id: string, expected: number, fields: ReservationFields): Promise<ReservationResult> {
    return this.write(id, expected, fields);
  }

  async remove(id: string, expected: number): Promise<void> {
    await this.write(id, expected, null);
  }

  /**
   * Écriture commune. `expected` : révision attendue (null : création) ; `fields` : null pour une
   * suppression. Les contrôles sont refaits à chaque tentative, sur le planning relu.
   */
  private write(
    id: string,
    expected: number | null,
    fields: ReservationFields | null,
  ): Promise<ReservationResult> {
    return this.mutex.run(async () => {
      for (let attempt = 1; ; attempt++) {
        const { config, planning } = await this.snapshots();
        if (config.system.maintenance) throw new HttpProblem(503, 'MAINTENANCE');
        const current = planning.reservations.find((r) => r.booking.id === id);
        if (expected === null && current) throw new HttpProblem(409, 'ALREADY_EXISTS');
        if (expected !== null) {
          if (!current) throw new HttpProblem(404, 'NOT_FOUND');
          if (current.revision !== expected) throw new HttpProblem(412, 'PRECONDITION_FAILED');
        }
        const checked = fields
          ? this.validate({ ...fields, id }, planning.reservations, validationSettings(config))
          : null;
        const booking = checked?.booking ?? null;
        const warnings = checked?.warnings ?? [];
        const at = this.now().toISOString();
        const revision = (current?.revision ?? 0) + 1;
        try {
          await this.o.planning.commit({
            base: planning,
            put: booking
              ? {
                  record: {
                    booking,
                    revision,
                    createdAt: current?.createdAt ?? at,
                    updatedAt: at,
                    ...(current?.anonymizedAt ? { anonymizedAt: current.anonymizedAt } : {}),
                  },
                  etag: current?.etag,
                }
              : undefined,
            // Checklist de préparation supprimée dans la même transaction (V0.9.2.0) : aucun
            // orphelin ; une case cochée entre-temps fait échouer puis recommencer la suppression.
            remove: booking
              ? undefined
              : {
                  id,
                  etag: (current as StoredReservation).etag,
                  checklistEtag: planning.checklists.find((x) => x.checklist.reservationId === id)
                    ?.etag,
                },
            updatedAt: at,
          });
        } catch (err) {
          if (err instanceof ScheduleConflictError) {
            if (attempt < MAX_WRITE_ATTEMPTS) continue;
            throw new HttpProblem(409, 'CONCURRENT_MODIFICATION');
          }
          if (err instanceof EntityValidationError)
            throw new HttpProblem(400, 'RESERVATION_TOO_LARGE', 'Réservation trop volumineuse.');
          throw err;
        }
        if (booking) await this.keepReferences(booking);
        return {
          version: revision,
          reservation: booking ?? (current as StoredReservation).booking,
          warnings,
        };
      }
    });
  }

  /**
   * Invariants, puis règles métier de `shared`, sur la réservation réduite à ses champs connus
   * (comme à l'import, AUD-01) ; renvoie la réservation à enregistrer et ses avertissements.
   */
  private validate(
    input: Record<string, unknown>,
    stored: StoredReservation[],
    settings: Settings,
  ): { booking: Booking; warnings: ReservationWarning[] } {
    const all = stored.map((s) => s.booking);
    // Plus de 50 versements (AB21) : refusé par la validation de `shared` (limite unique,
    // V0.4.6.0, décision D9).
    const errors = bookingErrors(input, settings);
    if (errors.length)
      throw new HttpProblem(400, 'INVALID_RESERVATION', summarize(errors).join(' ; '), {
        issues: ['structure'],
      });
    const r = pickBooking(input);
    const issues = saveIssues(r, all, settings);
    if (issues.length) {
      const { dateError, guestError } = checks(r, all, settings);
      const conflicts = all.filter(
        (s) => s.id !== r.id && startOf(r) < endOf(s) && startOf(s) < endOf(r),
      );
      // Chevauchement : 409 avec les réservations concernées (dates, heures, identifiants).
      if (issues.includes('dates') && dateError.startsWith('Chevauchement') && conflicts.length)
        throw new HttpProblem(409, 'OVERLAP', 'Chevauchement avec une autre réservation.', {
          conflicts: conflicts.map((c) => ({
            id: c.id,
            start: c.start,
            end: c.end,
            arrival: c.arrival,
            departure: c.departure,
          })),
        });
      const detail = issues.map((i) =>
        i === 'dates' ? dateError : i === 'guests' ? guestError : ISSUE_MESSAGES[i],
      );
      throw new HttpProblem(400, 'INVALID_RESERVATION', detail.join(' '), { issues });
    }
    return { booking: r, warnings: preparationWarnings(r, all, settings.prep) };
  }

  /**
   * Plateforme et options référencées repassées à l'état Désactivée si elles ont été supprimées
   * entre la validation et l'écriture (autre processus) : jamais de référence orpheline.
   */
  private async keepReferences(r: Booking) {
    for (let attempt = 0; attempt < 5; attempt++) {
      const s = await this.o.configuration.read();
      const at = this.now().toISOString();
      const platforms = s.platforms
        .filter((p) => p.id === r.platform && p.state === 'deleted')
        .map((p) => ({
          record: { ...p, state: 'disabled' as const, updatedAt: at },
          create: false,
        }));
      const options = s.options
        .filter((o) => (r.optionIds ?? []).includes(o.id) && o.state === 'deleted')
        .map((o) => ({
          record: { ...o, state: 'disabled' as const, updatedAt: at },
          create: false,
        }));
      if (!platforms.length && !options.length) return;
      try {
        await this.o.configuration.commit({ base: s, platforms, options, updatedAt: at });
        return;
      } catch (err) {
        if (!(err instanceof VersionConflictError)) throw err;
      }
    }
  }
}
