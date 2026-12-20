/**
 * Partition en mémoire (tests unitaires, développement sans Azurite, AB15) : même sémantique que
 * Azure Table Storage (ETag changé à chaque écriture, transactions atomiques, conflits 409 et 412).
 * Les données sont perdues à l'arrêt du processus.
 */
import {
  checkTransaction,
  definedProperties,
  type PartitionStore,
  StorageConflictError,
  type StoredEntity,
  type TransactionOperation,
} from './partitionStore';

export class MemoryPartition implements PartitionStore {
  private readonly rows = new Map<string, StoredEntity>();
  private counter = 0;

  constructor(private readonly partitionKey: string) {}

  async ensureTable() {}

  async list(select?: readonly string[]) {
    return [...this.rows.values()].map((e) => {
      const copy = structuredClone(e);
      if (!select) return copy;
      const properties = Object.fromEntries(
        Object.entries(copy.properties).filter(([k]) => select.includes(k)),
      );
      return { ...copy, properties };
    });
  }

  async get(rowKey: string) {
    const e = this.rows.get(rowKey);
    return e ? structuredClone(e) : null;
  }

  async transact(operations: TransactionOperation[]) {
    checkTransaction(this.partitionKey, operations);
    for (const op of operations) {
      const current = this.rows.get(op.rowKey);
      if (op.kind === 'create' && current) throw new StorageConflictError('exists');
      if (op.kind !== 'create' && op.etag !== undefined) {
        if (!current) throw new StorageConflictError('not-found');
        if (current.etag !== op.etag) throw new StorageConflictError('precondition');
      }
    }
    for (const op of operations)
      if (op.kind === 'delete') this.rows.delete(op.rowKey);
      else
        this.rows.set(op.rowKey, {
          rowKey: op.rowKey,
          etag: `W/"memoire-${++this.counter}"`,
          properties: definedProperties(op.properties),
        });
  }
}
