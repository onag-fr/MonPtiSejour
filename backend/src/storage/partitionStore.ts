/**
 * Accès à une partition de table (V0.3.3.0, ADR-020, ADR-061) : la seule abstraction de stockage
 * des dépôts. Deux implémentations : Azure Table Storage (Azurite en local, `azurePartition.ts`) et
 * mémoire (tests unitaires, `memoryPartition.ts`), de comportement identique (tests de contrat).
 *
 * Une transaction porte sur une seule partition (contrainte du service), 100 opérations au plus,
 * et réussit ou échoue en bloc. Une opération `replace` conditionnée par un ETag échoue si l'entité
 * a changé (412) ; une opération `create` échoue si l'entité existe (409) ; une opération `delete`
 * (V0.3.4.0) est toujours conditionnée par l'ETag lu (412 si périmé, entité absente : not-found).
 */
import { entityErrors, TABLE_LIMITS } from '@monptisejour/shared/tableStorageModel';

export type EntityValue = string | number | boolean;
/** Propriétés d'une entité, hors clés et ETag ; une valeur absente n'est pas stockée. */
export type EntityProperties = Record<string, EntityValue | undefined>;
export type StoredEntity = {
  rowKey: string;
  etag: string;
  properties: Record<string, EntityValue>;
};

export type TransactionOperation =
  | { kind: 'create'; rowKey: string; properties: EntityProperties }
  | { kind: 'replace'; rowKey: string; properties: EntityProperties; etag?: string }
  | { kind: 'delete'; rowKey: string; etag: string };

/** Nombre maximal d'opérations d'une transaction (contrainte du service). */
export const MAX_TRANSACTION_OPERATIONS = 100;

export type StorageConflictReason = 'precondition' | 'exists' | 'not-found';

/** Échec d'une transaction pour cause de concurrence ou d'existence (aucune écriture effectuée). */
export class StorageConflictError extends Error {
  constructor(readonly reason: StorageConflictReason) {
    super(`Conflit de stockage : ${reason}`);
  }
}

/** Entité refusée avant écriture (limites du service, clés interdites). */
export class EntityValidationError extends Error {
  constructor(readonly issues: string[]) {
    super('Entité invalide : ' + issues.join(' ; '));
  }
}

export interface PartitionStore {
  /** Crée la table si elle n'existe pas (idempotent). */
  ensureTable(): Promise<void>;
  /**
   * Toutes les entités de la partition (aucune si la table n'existe pas encore). `select`
   * (V0.9.3.0) : seules ces propriétés sont lues (projection du service), clés et ETag compris.
   */
  list(select?: readonly string[]): Promise<StoredEntity[]>;
  get(rowKey: string): Promise<StoredEntity | null>;
  /** Transaction atomique ; lève StorageConflictError sans aucune écriture en cas de conflit. */
  transact(operations: TransactionOperation[]): Promise<void>;
}

/**
 * Opérations en transactions successives de 100 opérations au plus (restauration sous maintenance,
 * V0.3.6.0) : chaque transaction est atomique, l'ensemble ne l'est pas.
 */
export async function transactInChunks(store: PartitionStore, operations: TransactionOperation[]) {
  for (let i = 0; i < operations.length; i += MAX_TRANSACTION_OPERATIONS)
    await store.transact(operations.slice(i, i + MAX_TRANSACTION_OPERATIONS));
}

/** Propriétés sans valeurs absentes (une propriété null ou indéfinie n'est pas stockée). */
export function definedProperties(properties: EntityProperties): Record<string, EntityValue> {
  const out: Record<string, EntityValue> = {};
  for (const [k, v] of Object.entries(properties)) if (v !== undefined) out[k] = v;
  return out;
}

/** Contrôles avant écriture communs aux deux implémentations. */
export function checkTransaction(partitionKey: string, operations: TransactionOperation[]) {
  const issues: string[] = [];
  if (!operations.length) issues.push('transaction vide');
  if (operations.length > MAX_TRANSACTION_OPERATIONS) issues.push('transaction trop longue');
  if (new Set(operations.map((o) => o.rowKey)).size !== operations.length)
    issues.push('entité présente deux fois dans la transaction');
  for (const op of operations)
    issues.push(
      ...entityErrors({
        PartitionKey: partitionKey,
        RowKey: op.rowKey,
        ...(op.kind === 'delete' ? {} : definedProperties(op.properties)),
      }).map((e) => `${op.rowKey} : ${e}`),
    );
  if (issues.length) throw new EntityValidationError(issues);
}

export { TABLE_LIMITS };
