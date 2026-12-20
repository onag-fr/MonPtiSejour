/**
 * Persistance du backend (V0.3.3.0) : dépôts de configuration et de planning selon la
 * configuration du stockage (mémoire, Azurite ou Azure), initialisation idempotente (ADR-056)
 * relancée jusqu'au succès. Tant qu'elle n'a pas abouti, la santé et les points d'accès qui
 * lisent les données répondent 503 (AB12).
 */
import type { StorageConfig } from './config';
import { CONFIGURATION_PARTITION, CONFIGURATION_TABLE } from './configuration/entities';
import { ConfigurationRepository } from './configuration/repository';
import type { Logger } from './logger';
import { PLANNING_PARTITION, PLANNING_TABLE, PlanningRepository } from './planning/repository';
import {
  AzureBlobStore,
  BACKUPS_CONTAINER,
  type BlobStore,
  createContainerClient,
  MemoryBlobStore,
} from './storage/blobStore';
import { AzurePartition, createTableClient } from './storage/azurePartition';
import { MemoryPartition } from './storage/memoryPartition';
import type { PartitionStore } from './storage/partitionStore';
import { TASKS_PARTITION } from './tasks/model';
import { TaskRepository } from './tasks/repository';

export type Persistence = {
  configuration: ConfigurationRepository;
  planning: PlanningRepository;
  /** Tâches de l'hébergement (V0.9.3.0) : partition TASKS de la table Planning. */
  tasks: TaskRepository;
  /** Conteneur privé des fichiers (logo, V0.3.5.0). */
  assets: BlobStore;
  /**
   * Conteneur privé des sauvegardes (V0.3.6.0, compte de sauvegarde) : hors de l'initialisation,
   * son indisponibilité n'affecte ni la santé ni l'application (AB12).
   */
  backups: BlobStore;
  /** Vrai une fois l'initialisation réussie. */
  isReady(): boolean;
  /** Initialise le stockage (idempotent) et marque la persistance prête. */
  initialize(now?: () => Date): Promise<void>;
};

export function createPersistence(storage: StorageConfig): Persistence {
  const partition = (table: string, key: string): PartitionStore =>
    storage.kind === 'memory'
      ? new MemoryPartition(key)
      : new AzurePartition(createTableClient(storage, table), key);
  const configuration = new ConfigurationRepository(
    partition(CONFIGURATION_TABLE, CONFIGURATION_PARTITION),
  );
  const planning = new PlanningRepository(partition(PLANNING_TABLE, PLANNING_PARTITION));
  const tasks = new TaskRepository(partition(PLANNING_TABLE, TASKS_PARTITION));
  const assets: BlobStore =
    storage.kind === 'memory'
      ? new MemoryBlobStore()
      : new AzureBlobStore(createContainerClient(storage));
  const backups: BlobStore =
    storage.kind === 'memory'
      ? new MemoryBlobStore()
      : new AzureBlobStore(createContainerClient(storage, BACKUPS_CONTAINER));
  let ready = false;
  return {
    configuration,
    planning,
    tasks,
    assets,
    backups,
    isReady: () => ready,
    async initialize(now = () => new Date()) {
      const at = now().toISOString();
      await configuration.initialize(at);
      await planning.initialize(at);
      await tasks.initialize();
      await assets.ensureContainer();
      ready = true;
    },
  };
}

/** Code d'erreur sans détail (AB09) : jamais de message, qui pourrait contenir des données. */
export const errorCode = (err: unknown) =>
  typeof err === 'object' && err !== null && 'code' in err
    ? String((err as { code?: unknown }).code).slice(0, 64)
    : err instanceof Error
      ? err.name
      : 'inconnue';

/**
 * Initialisation en arrière-plan avec nouvelles tentatives espacées (1 s à 30 s). Les journaux ne
 * portent que le code d'erreur, jamais de détail du stockage (AB09).
 */
export async function initializeWithRetry(
  persistence: Persistence,
  logger: Logger,
  wait: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
  maxAttempts = Infinity,
) {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await persistence.initialize();
      logger.info('storage_ready', { attempt });
      return true;
    } catch (err) {
      logger.warn('storage_init_failed', { attempt, error: errorCode(err) });
      if (attempt < maxAttempts) await wait(Math.min(30_000, 1000 * 2 ** (attempt - 1)));
    }
  }
  return false;
}
