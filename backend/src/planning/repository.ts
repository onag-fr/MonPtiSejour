/**
 * Dépôt du planning (table Planning, partition PLANNING, DATA_MODEL.md) : en V0.3.3.0,
 * initialisation du marqueur SCHEDULE_VERSION et lecture des références des réservations aux
 * plateformes et options (suppression logique, ADR-067). La gestion des réservations est l'objet
 * de V0.3.4.0 ; les noms de propriétés suivent le type `Booking` (`platform`, `optionIdsJson`).
 */
import { type PartitionStore, StorageConflictError } from '../storage/partitionStore';

export const PLANNING_TABLE = 'Planning';
export const PLANNING_PARTITION = 'PLANNING';
export const SCHEDULE_VERSION_KEY = 'SCHEDULE_VERSION';
export const RESERVATION_PREFIX = 'RESERVATION_';

export type PlanningReferences = { platformIds: Set<string>; optionIds: Set<string> };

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
