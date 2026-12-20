/**
 * Checklists de préparation des réservations (V0.9.2.0, ANALYSE_0.9.2.0.md) : lecture sans
 * création, initialisation idempotente et atomique à la première ouverture (P2), opérations ciblées
 * par tâche appliquées à l'état le plus récent et fusionnées entre appareils (P3, ADR-070 : lecture,
 * opération pure de `shared`, remplacement conditionné par l'ETag, nouvelle tentative en cas de
 * conflit). Refus : fonctionnalité désactivée, séjour terminé (consultation seule, P6),
 * maintenance. Aucun libellé dans les journaux (AB09).
 */
import { randomUUID } from 'node:crypto';
import {
  applyOperation,
  type ChecklistOperation,
  createChecklist,
  type ReservationChecklist,
} from '@monptisejour/shared/checklist';
import { PROPERTY_TIME_ZONE, wallClock } from '@monptisejour/shared/clock';
import { type Booking, status } from '@monptisejour/shared/domain';
import type { ConfigurationSnapshot } from '../configuration/model';
import { type ConfigurationRepository, NotInitializedError } from '../configuration/repository';
import type { PlanningRepository } from '../planning/repository';
import { ChecklistGuardError } from '../planning/repository';
import { HttpProblem } from '../problem';
import { Mutex } from '../storage/mutex';
import { EntityValidationError, StorageConflictError } from '../storage/partitionStore';

/** Tentatives d'une opération en cas d'écriture concurrente sur la même checklist. */
export const MAX_CHECKLIST_ATTEMPTS = 5;

export type ChecklistServiceOptions = {
  planning: PlanningRepository;
  configuration: ConfigurationRepository;
  now?: () => Date;
  newId?: () => string;
};

/** Réponse de lecture : checklist initialisée, ou indication contraire (aucune création). */
export type ChecklistView =
  | { initialized: false }
  | { initialized: true; checklist: ReservationChecklist };

export class ChecklistService {
  private readonly mutex = new Mutex();
  private readonly now: () => Date;
  private readonly newId: () => string;

  constructor(private readonly o: ChecklistServiceOptions) {
    this.now = o.now ?? (() => new Date());
    this.newId = o.newId ?? randomUUID;
  }

  private async config(): Promise<ConfigurationSnapshot> {
    try {
      return await this.o.configuration.read();
    } catch (err) {
      if (err instanceof NotInitializedError) throw new HttpProblem(503, 'SERVICE_UNAVAILABLE');
      throw err;
    }
  }

  private async reservation(id: string): Promise<Booking> {
    let planning;
    try {
      planning = await this.o.planning.read();
    } catch (err) {
      if (err instanceof NotInitializedError) throw new HttpProblem(503, 'SERVICE_UNAVAILABLE');
      throw err;
    }
    const found = planning.reservations.find((r) => r.booking.id === id);
    if (!found) throw new HttpProblem(404, 'NOT_FOUND');
    return found.booking;
  }

  /** Vrai après la date et l'heure de départ, dans le fuseau de l'hébergement (P6). */
  private ended(b: Booking) {
    const c = wallClock(this.now(), PROPERTY_TIME_ZONE);
    return status(b, `${c.date}T${c.time}`) === 'past';
  }

  /** Contrôles communs aux écritures : maintenance, activation, réservation, séjour en cours. */
  private async writable(id: string) {
    const config = await this.config();
    if (config.system.maintenance) throw new HttpProblem(503, 'MAINTENANCE');
    if (!config.preparation.enabled) throw new HttpProblem(409, 'CHECKLIST_DISABLED');
    const booking = await this.reservation(id);
    if (this.ended(booking)) throw new HttpProblem(409, 'STAY_ENDED');
    return config;
  }

  /** Lecture seule : ne crée jamais de checklist (affichage du résumé). */
  async get(id: string): Promise<ChecklistView> {
    await this.reservation(id);
    const stored = await this.o.planning.getChecklist(id);
    return stored ? { initialized: true, checklist: stored.checklist } : { initialized: false };
  }

  /**
   * Initialisation idempotente : copie du modèle si la checklist n'existe pas encore (201), sinon
   * checklist existante (200). Aucune initialisation pour un séjour terminé.
   */
  initialize(id: string): Promise<{ created: boolean; checklist: ReservationChecklist }> {
    return this.mutex.run(async () => {
      for (let attempt = 1; ; attempt++) {
        const existing = await this.o.planning.getChecklist(id);
        if (existing) return { created: false, checklist: existing.checklist };
        const config = await this.writable(id);
        const checklist = createChecklist(
          config.preparation,
          id,
          this.now().toISOString(),
          this.newId,
        );
        try {
          await this.o.planning.createChecklist(checklist);
          return { created: true, checklist };
        } catch (err) {
          if (!(err instanceof ChecklistGuardError)) throw err;
          if (err.reason === 'reservation-missing') throw new HttpProblem(404, 'NOT_FOUND');
          // Créée par un autre processus, ou réservation modifiée : relire.
          if (attempt >= MAX_CHECKLIST_ATTEMPTS)
            throw new HttpProblem(409, 'CONCURRENT_MODIFICATION');
        }
      }
    });
  }

  /**
   * Opération ciblée sur une tâche, appliquée à l'état le plus récent : deux opérations sur des
   * tâches différentes se composent toujours ; sur une même tâche, la dernière l'emporte.
   */
  operate(id: string, op: ChecklistOperation): Promise<ReservationChecklist> {
    return this.mutex.run(async () => {
      await this.writable(id);
      for (let attempt = 1; ; attempt++) {
        const stored = await this.o.planning.getChecklist(id);
        if (!stored) throw new HttpProblem(409, 'CHECKLIST_NOT_INITIALIZED');
        const result = applyOperation(stored.checklist, op, this.now().toISOString());
        if (!result.ok) {
          if (result.reason === 'not-found') throw new HttpProblem(404, 'TASK_NOT_FOUND');
          if (result.reason === 'limit') throw new HttpProblem(409, 'LIMIT_REACHED');
          throw new HttpProblem(400, 'INVALID_TASK');
        }
        if (!result.changed) return result.checklist;
        try {
          await this.o.planning.replaceChecklist(result.checklist, stored.etag);
          return result.checklist;
        } catch (err) {
          if (err instanceof EntityValidationError) throw new HttpProblem(409, 'LIMIT_REACHED');
          if (!(err instanceof StorageConflictError)) throw err;
          if (err.reason === 'not-found') throw new HttpProblem(404, 'NOT_FOUND');
          if (attempt >= MAX_CHECKLIST_ATTEMPTS)
            throw new HttpProblem(409, 'CONCURRENT_MODIFICATION');
        }
      }
    });
  }
}
