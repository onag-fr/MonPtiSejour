import { afterAll, describe, expect, it } from 'vitest';
import { azuriteStorage } from '../testing/azurite';
import { AzurePartition, createTableClient, TOMBSTONE } from './azurePartition';
import { MemoryPartition } from './memoryPartition';
import { Mutex } from './mutex';
import { describePartitionContract } from './partitionContract';

describePartitionContract('mémoire', async () => new MemoryPartition('P'));

// Azurite : une table neuve par test (préfixe isolé), supprimée à la fin.
const cleanups: (() => Promise<void>)[] = [];
let n = 0;
describePartitionContract('Azure Table Storage (Azurite)', async () => {
  const table = `Contrat${n++}`;
  const { storage, cleanup } = await azuriteStorage([table]);
  cleanups.push(cleanup);
  return new AzurePartition(createTableClient(storage, table), 'P');
});
afterAll(async () => {
  for (const c of cleanups) await c();
});

describe('pierre tombale résiduelle (Azurite, V0.3.4.0)', () => {
  it('ignorée par les lectures, sans donnée', async () => {
    const { storage, cleanup } = await azuriteStorage(['Tombe']);
    cleanups.push(cleanup);
    const client = createTableClient(storage, 'Tombe');
    const p = new AzurePartition(client, 'P');
    await p.ensureTable();
    await p.transact([{ kind: 'create', rowKey: 'VIVANT', properties: { v: 1 } }]);
    // Arrêt simulé entre les deux étapes : pierre tombale laissée en place.
    await client.createEntity({ partitionKey: 'P', rowKey: 'MORT', [TOMBSTONE]: true });
    expect(await p.get('MORT')).toBeNull();
    expect((await p.list()).map((e) => e.rowKey)).toEqual(['VIVANT']);
  });
});

describe('client de table Azure (production)', () => {
  it('compte par identité managée, sans clé ; préfixe de tables appliqué', () => {
    const client = createTableClient(
      {
        kind: 'azure',
        tablePrefix: 'x',
        dataAccount: 'stcompte',
        backupAccount: 'stsauvegarde',
        managedIdentityClientId: '99999999-8888-4777-8666-555555555555',
      },
      'Configuration',
    );
    expect(client.url).toBe('https://stcompte.table.core.windows.net');
    expect(client.tableName).toBe('xConfiguration');
  });
});

describe('mutex applicatif (AB08)', () => {
  it('sérialise les tâches, même après un échec', async () => {
    const m = new Mutex();
    const order: string[] = [];
    const task = (name: string, ms: number, fail = false) =>
      m.run(async () => {
        order.push(`début ${name}`);
        await new Promise((r) => setTimeout(r, ms));
        order.push(`fin ${name}`);
        if (fail) throw new Error(name);
        return name;
      });
    const results = await Promise.allSettled([task('a', 20, true), task('b', 1), task('c', 1)]);
    expect(order).toEqual(['début a', 'fin a', 'début b', 'fin b', 'début c', 'fin c']);
    expect(results.map((r) => r.status)).toEqual(['rejected', 'fulfilled', 'fulfilled']);
  });
});
