/**
 * Dépôt des tâches (V0.9.3.0, T1) sur la partition TASKS de la table Planning (mémoire ou Azure) :
 * une entité par tâche, chaque écriture conditionnée par l'ETag de sa seule entité (deux tâches
 * différentes ne se gênent jamais, T4). Empreinte lue par projection (T17-c) : une seule requête,
 * sans intitulés ni descriptions.
 */
import { type Task, tasksSignature, type TasksSignature } from '@monptisejour/shared/tasks';
import {
  type PartitionStore,
  transactInChunks,
  type TransactionOperation,
} from '../storage/partitionStore';
import {
  CorruptTaskError,
  SIGNATURE_PROPERTIES,
  type StoredTask,
  TASK_PREFIX,
  taskFromEntity,
  taskToEntity,
} from './model';

export class TaskRepository {
  constructor(private readonly store: PartitionStore) {}

  /** Table créée si besoin (idempotent ; la table Planning existe déjà en pratique). */
  async initialize() {
    await this.store.ensureTable();
  }

  async list(): Promise<StoredTask[]> {
    return (await this.store.list())
      .filter((e) => e.rowKey.startsWith(TASK_PREFIX))
      .map((e) => taskFromEntity(e.rowKey, e.properties, e.etag));
  }

  async get(id: string): Promise<StoredTask | null> {
    const e = await this.store.get(TASK_PREFIX + id);
    return e ? taskFromEntity(e.rowKey, e.properties, e.etag) : null;
  }

  /** Empreinte des tâches (T17-c), calculée à la lecture : rien n'est stocké. */
  async signature(): Promise<TasksSignature> {
    const rows = (await this.store.list(SIGNATURE_PROPERTIES))
      .filter((e) => e.rowKey.startsWith(TASK_PREFIX))
      .map((e) => {
        const { done, revision, updatedAt } = e.properties;
        if (
          typeof done !== 'boolean' ||
          typeof revision !== 'number' ||
          typeof updatedAt !== 'string'
        )
          throw new CorruptTaskError(e.rowKey, 'empreinte');
        return { id: e.rowKey.slice(TASK_PREFIX.length), done, revision, updatedAt };
      });
    return tasksSignature(rows);
  }

  /** Création exclusive ; StorageConflictError (`exists`) si l'identifiant existe déjà. */
  async create(task: Task) {
    await this.store.transact([
      { kind: 'create', rowKey: TASK_PREFIX + task.id, properties: taskToEntity(task) },
    ]);
  }

  /** Remplacement conditionné par l'ETag lu ; StorageConflictError sinon. */
  async replace(task: Task, etag: string) {
    await this.store.transact([
      { kind: 'replace', rowKey: TASK_PREFIX + task.id, properties: taskToEntity(task), etag },
    ]);
  }

  /** Suppression conditionnée par l'ETag lu ; StorageConflictError sinon. */
  async delete(id: string, etag: string) {
    await this.store.transact([{ kind: 'delete', rowKey: TASK_PREFIX + id, etag }]);
  }

  /**
   * Remplace toutes les tâches (restauration sous maintenance, ADR-043) : écriture idempotente de
   * celles du fichier, suppression des autres, par transactions de 100 opérations.
   */
  async replaceAll(tasks: Task[]) {
    const current = (await this.store.list()).filter((e) => e.rowKey.startsWith(TASK_PREFIX));
    const writes = tasks.map(
      (t): TransactionOperation => ({
        kind: 'replace',
        rowKey: TASK_PREFIX + t.id,
        properties: taskToEntity(t),
      }),
    );
    const kept = new Set(writes.map((w) => w.rowKey));
    const deletes = current
      .filter((e) => !kept.has(e.rowKey))
      .map((e): TransactionOperation => ({ kind: 'delete', rowKey: e.rowKey, etag: e.etag }));
    const operations = [...writes, ...deletes];
    if (operations.length) await transactInChunks(this.store, operations);
  }
}
