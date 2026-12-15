/**
 * Partition Azure Table Storage (V0.3.3.0) : Azure par identité managée en production (ADR-014,
 * aucune clé), Azurite en local (connexion de développement « UseDevelopmentStorage=true », clé
 * publique de l'émulateur portée par le SDK). Vérifiée contre Azurite par les tests de contrat.
 */
import { ManagedIdentityCredential } from '@azure/identity';
import { odata, TableClient, type TableTransactionEntityResponse } from '@azure/data-tables';
import type { StorageConfig } from '../config';
import {
  checkTransaction,
  definedProperties,
  type EntityValue,
  type PartitionStore,
  StorageConflictError,
  type StoredEntity,
  type TransactionOperation,
} from './partitionStore';

type RawEntity = Record<string, unknown> & { rowKey?: string; etag?: string };
const SYSTEM_PROPERTIES = new Set([
  'partitionKey',
  'rowKey',
  'etag',
  'timestamp',
  'odata.metadata',
]);

function toStored(raw: RawEntity): StoredEntity {
  const properties: Record<string, EntityValue> = {};
  for (const [k, v] of Object.entries(raw))
    if (!SYSTEM_PROPERTIES.has(k) && ['string', 'number', 'boolean'].includes(typeof v))
      properties[k] = v as EntityValue;
  return { rowKey: String(raw.rowKey), etag: String(raw.etag), properties };
}

const statusOf = (err: unknown) =>
  typeof err === 'object' && err !== null && 'statusCode' in err
    ? (err as { statusCode?: number }).statusCode
    : undefined;

/** Client de table selon la configuration du stockage (jamais pour le mode mémoire). */
export function createTableClient(
  storage: Exclude<StorageConfig, { kind: 'memory' }>,
  table: string,
): TableClient {
  const name = storage.tablePrefix + table;
  if (storage.kind === 'azurite')
    return TableClient.fromConnectionString('UseDevelopmentStorage=true', name, {
      allowInsecureConnection: true,
    });
  return new TableClient(
    `https://${storage.dataAccount}.table.core.windows.net`,
    name,
    new ManagedIdentityCredential({ clientId: storage.managedIdentityClientId }),
  );
}

export class AzurePartition implements PartitionStore {
  constructor(
    private readonly client: TableClient,
    private readonly partitionKey: string,
  ) {}

  async ensureTable() {
    await this.client.createTable();
  }

  async list() {
    const out: StoredEntity[] = [];
    const iterator = this.client.listEntities<RawEntity>({
      queryOptions: { filter: odata`PartitionKey eq ${this.partitionKey}` },
    });
    try {
      for await (const raw of iterator) out.push(toStored(raw));
    } catch (err) {
      // Table absente (stockage non initialisé) : partition vide, comme en mémoire.
      if (statusOf(err) === 404) return [];
      throw err;
    }
    return out;
  }

  async get(rowKey: string) {
    try {
      return toStored(await this.client.getEntity<RawEntity>(this.partitionKey, rowKey));
    } catch (err) {
      if (statusOf(err) === 404) return null;
      throw err;
    }
  }

  async transact(operations: TransactionOperation[]) {
    checkTransaction(this.partitionKey, operations);
    const entity = (op: TransactionOperation) => ({
      partitionKey: this.partitionKey,
      rowKey: op.rowKey,
      ...definedProperties(op.properties),
    });
    let responses: TableTransactionEntityResponse[] | undefined;
    try {
      const result = await this.client.submitTransaction(
        operations.map((op) =>
          op.kind === 'create'
            ? (['create', entity(op)] as const)
            : op.etag === undefined
              ? (['upsert', entity(op), 'Replace'] as const)
              : (['update', entity(op), 'Replace', { etag: op.etag }] as const),
        ),
      );
      responses = result.subResponses;
    } catch (err) {
      const status = statusOf(err);
      if (status === 409) throw new StorageConflictError('exists');
      if (status === 412) throw new StorageConflictError('precondition');
      if (status === 404) throw new StorageConflictError('not-found');
      throw err;
    }
    const failed = responses?.find((r) => r.status >= 300);
    if (failed) throw new Error(`Transaction refusée (statut ${failed.status})`);
  }
}
