/**
 * Dépôt du planning (table Planning, partition PLANNING, DATA_MODEL.md) : marqueur
 * SCHEDULE_VERSION (V0.3.3.0), références des réservations aux plateformes et options
 * (suppression logique, ADR-067) et, depuis V0.3.4.0, lecture et écriture des réservations. Toute
 * écriture est une transaction de la partition qui met aussi à jour le marqueur, conditionnée par
 * son ETag lu (ADR-018) : une écriture concurrente fait échouer la transaction, sans rien écrire.
 */
import { NotInitializedError } from '../configuration/repository';
import {
  type PartitionStore,
  StorageConflictError,
  transactInChunks,
  type TransactionOperation,
} from '../storage/partitionStore';
import {
  RESERVATION_PREFIX,
  type ReservationRecord,
  reservationFromEntity,
  reservationToEntity,
  type StoredReservation,
} from './model';

export const PLANNING_TABLE = 'Planning';
export const PLANNING_PARTITION = 'PLANNING';
export const SCHEDULE_VERSION_KEY = 'SCHEDULE_VERSION';
export { RESERVATION_PREFIX };

export type PlanningReferences = { platformIds: Set<string>; optionIds: Set<string> };

export type PlanningSnapshot = {
  /** Compteur du marqueur SCHEDULE_VERSION (interne : chaque réservation a sa propre révision). */
  version: number;
  markerEtag: string;
  reservations: StoredReservation[];
};

/** Modification du planning : écriture ou suppression d'une réservation, sur la base lue. */
export type PlanningChange = {
  base: PlanningSnapshot;
  /** Réservation créée (sans ETag) ou remplacée (ETag de l'entité lue). */
  put?: { record: ReservationRecord; etag?: string };
  remove?: { id: string; etag: string };
  updatedAt: string;
};

/** Le planning a changé depuis la lecture (autre écriture) : relire et revalider. */
export class ScheduleConflictError extends Error {
  constructor() {
    super('Planning modifié depuis la lecture.');
  }
}

export class PlanningRepository {
  constructor(private readonly store: PartitionStore) {}

  async initialize(now: string) {
    await this.store.ensureTable();
    if (await this.store.get(SCHEDULE_VERSION_KEY)) return;
    try {
      await this.store.transact([
        {
          kind: 'create',
          rowKey: SCHEDULE_VERSION_KEY,
          properties: { version: 1, updatedAt: now },
        },
      ]);
    } catch (err) {
      if (!(err instanceof StorageConflictError && err.reason === 'exists')) throw err;
    }
  }

  async read(): Promise<PlanningSnapshot> {
    const entities = await this.store.list();
    const marker = entities.find((e) => e.rowKey === SCHEDULE_VERSION_KEY);
    if (!marker || typeof marker.properties.version !== 'number') throw new NotInitializedError();
    return {
      version: marker.properties.version,
      markerEtag: marker.etag,
      reservations: entities
        .filter((e) => e.rowKey.startsWith(RESERVATION_PREFIX))
        .map((e) => reservationFromEntity(e.rowKey, e.properties, e.etag)),
    };
  }

  /**
   * Compteur du marqueur SCHEDULE_VERSION seul, sans lire les réservations (V0.4.3.0, `/bootstrap`) :
   * le frontend y repère une modification du planning faite par une autre session.
   */
  async version(): Promise<number> {
    const marker = await this.store.get(SCHEDULE_VERSION_KEY);
    if (!marker || typeof marker.properties.version !== 'number') throw new NotInitializedError();
    return marker.properties.version;
  }

  /** ETag courant du marqueur SCHEDULE_VERSION (lecture cohérente des sauvegardes). */
  async markerEtag(): Promise<string | null> {
    return (await this.store.get(SCHEDULE_VERSION_KEY))?.etag ?? null;
  }

  /** Enregistre la modification avec le marqueur ; lève ScheduleConflictError sans rien écrire. */
  async commit(change: PlanningChange) {
    const operations: TransactionOperation[] = [];
    if (change.put) {
      const rowKey = RESERVATION_PREFIX + change.put.record.booking.id;
      const properties = reservationToEntity(change.put.record);
      operations.push(
        change.put.etag === undefined
          ? { kind: 'create', rowKey, properties }
          : { kind: 'replace', rowKey, properties, etag: change.put.etag },
      );
    }
    if (change.remove)
      operations.push({
        kind: 'delete',
        rowKey: RESERVATION_PREFIX + change.remove.id,
        etag: change.remove.etag,
      });
    operations.push({
      kind: 'replace',
      rowKey: SCHEDULE_VERSION_KEY,
      properties: { version: change.base.version + 1, updatedAt: change.updatedAt },
      etag: change.base.markerEtag,
    });
    try {
      await this.store.transact(operations);
    } catch (err) {
      if (err instanceof StorageConflictError) throw new ScheduleConflictError();
      throw err;
    }
  }

  /**
   * Incrémente le marqueur seul (activation et levée de la maintenance, V0.3.6.0) : toute
   * écriture du planning lancée avant échoue à sa transaction.
   */
  async touch(at: string) {
    for (let attempt = 1; ; attempt++) {
      const marker = await this.store.get(SCHEDULE_VERSION_KEY);
      if (!marker || typeof marker.properties.version !== 'number') throw new NotInitializedError();
      try {
        await this.store.transact([
          {
            kind: 'replace',
            rowKey: SCHEDULE_VERSION_KEY,
            properties: { version: marker.properties.version + 1, updatedAt: at },
            etag: marker.etag,
          },
        ]);
        return;
      } catch (err) {
        if (!(err instanceof StorageConflictError) || attempt >= 10) throw err;
      }
    }
  }

  /**
   * Remplace toutes les réservations (restauration sous maintenance, ADR-043) : écriture
   * idempotente, suppression des réservations absentes, puis marqueur incrémenté.
   */
  async replaceAll(records: ReservationRecord[], at: string) {
    const current = await this.store.list();
    const marker = current.find((e) => e.rowKey === SCHEDULE_VERSION_KEY);
    if (!marker || typeof marker.properties.version !== 'number') throw new NotInitializedError();
    const writes = records.map(
      (r): TransactionOperation => ({
        kind: 'replace',
        rowKey: RESERVATION_PREFIX + r.booking.id,
        properties: reservationToEntity(r),
      }),
    );
    const kept = new Set(writes.map((w) => w.rowKey));
    const deletes = current
      .filter((e) => e.rowKey.startsWith(RESERVATION_PREFIX) && !kept.has(e.rowKey))
      .map((e): TransactionOperation => ({ kind: 'delete', rowKey: e.rowKey, etag: e.etag }));
    await transactInChunks(this.store, [...writes, ...deletes]);
    await this.store.transact([
      {
        kind: 'replace',
        rowKey: SCHEDULE_VERSION_KEY,
        properties: { version: marker.properties.version + 1, updatedAt: at },
      },
    ]);
  }

  /** Plateformes et options référencées par au moins une réservation. */
  async references(): Promise<PlanningReferences> {
    const platformIds = new Set<string>();
    const optionIds = new Set<string>();
    for (const e of await this.store.list()) {
      if (!e.rowKey.startsWith(RESERVATION_PREFIX)) continue;
      if (typeof e.properties.platform === 'string') platformIds.add(e.properties.platform);
      if (typeof e.properties.optionIdsJson === 'string') {
        // Une liste illisible n'est jamais ignorée : une option pourrait être supprimée à tort.
        let ids: unknown;
        try {
          ids = JSON.parse(e.properties.optionIdsJson);
        } catch {
          ids = undefined;
        }
        if (!Array.isArray(ids)) throw new Error(`Entité ${e.rowKey} illisible : optionIdsJson`);
        for (const id of ids) if (typeof id === 'string') optionIds.add(id);
      }
    }
    return { platformIds, optionIds };
  }
}
