/**
 * Défaillances du stockage (V0.3.3.0) : les erreurs inattendues sont propagées telles quelles,
 * jamais confondues avec un conflit ; les codes HTTP d'Azure sont traduits en conflits typés.
 */
import type { TableClient } from '@azure/data-tables';
import { describe, expect, it } from 'vitest';
import { CONFIGURATION_PARTITION } from '../configuration/entities';
import { ConfigurationRepository } from '../configuration/repository';
import { PlanningRepository } from '../planning/repository';
import { AzurePartition } from './azurePartition';
import { MemoryPartition } from './memoryPartition';
import { type PartitionStore, StorageConflictError } from './partitionStore';

const NOW = '2026-12-15T08:00:00.000Z';
const panne = new Error('panne du stockage');

/** Partition mémoire dont les transactions échouent après `ok` réussites. */
function failingAfter(ok: number): PartitionStore {
  const inner = new MemoryPartition(CONFIGURATION_PARTITION);
  let n = 0;
  return {
    ensureTable: () => inner.ensureTable(),
    list: () => inner.list(),
    get: (k) => inner.get(k),
    transact: async (ops) => {
      if (n++ >= ok) throw panne;
      return inner.transact(ops);
    },
  };
}

describe('défaillances du stockage', () => {
  it('dépôt de configuration : erreurs inattendues propagées (initialisation, écriture, SYSTEM)', async () => {
    await expect(new ConfigurationRepository(failingAfter(0)).initialize(NOW)).rejects.toBe(panne);
    const repo = new ConfigurationRepository(failingAfter(2));
    await repo.initialize(NOW);
    const base = await repo.read();
    await expect(repo.commit({ base, updatedAt: NOW })).rejects.toBe(panne);
    await expect(repo.writeSystem(base.system, base)).rejects.toBe(panne);
  });

  it('dépôt du planning : erreur inattendue propagée à l’initialisation', async () => {
    await expect(new PlanningRepository(failingAfter(0)).initialize(NOW)).rejects.toBe(panne);
  });

  it('partition Azure : codes 409, 412, 404 traduits ; autres erreurs propagées', async () => {
    const rest = (statusCode: number) => Object.assign(new Error('rest'), { statusCode });
    const partition = (client: Partial<TableClient>) =>
      new AzurePartition(client as TableClient, 'P');
    const ops = [{ kind: 'create' as const, rowKey: 'A', properties: { v: 1 } }];
    for (const [status, reason] of [
      [409, 'exists'],
      [412, 'precondition'],
      [404, 'not-found'],
    ] as const)
      await expect(
        partition({ submitTransaction: () => Promise.reject(rest(status)) }).transact(ops),
      ).rejects.toEqual(new StorageConflictError(reason));
    await expect(
      partition({ submitTransaction: () => Promise.reject(rest(500)) }).transact(ops),
    ).rejects.toThrow('rest');
    await expect(
      partition({ submitTransaction: () => Promise.reject('texte') }).transact(ops),
    ).rejects.toBe('texte');
    await expect(
      partition({
        submitTransaction: () =>
          Promise.resolve({ status: 202, subResponses: [{ status: 500, rowKey: 'A' }] }),
      } as unknown as Partial<TableClient>).transact(ops),
    ).rejects.toThrow('statut 500');
    await expect(
      partition({ getEntity: () => Promise.reject(rest(503)) }).get('A'),
    ).rejects.toThrow('rest');
    await expect(
      partition({
        listEntities: async function* () {
          throw rest(503);
        } as unknown as TableClient['listEntities'],
      }).list(),
    ).rejects.toThrow('rest');
  });
});
