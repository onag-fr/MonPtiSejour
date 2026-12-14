/**
 * Accès réel aux comptes de stockage pour le diagnostic du POC (V0.3.2.x), par l'identité managée
 * d'accès aux données (ADR-014), sans clé ni chaîne de connexion. Exercé uniquement sur Azure
 * pendant le POC (hors couverture des tests unitaires, comme server.ts) ; point de départ des
 * dépôts Azure de V0.3.3.0. Éléments de test créés puis supprimés ; aucune donnée métier.
 */
import { TableClient } from '@azure/data-tables';
import { ManagedIdentityCredential } from '@azure/identity';
import { BlobServiceClient } from '@azure/storage-blob';
import { randomUUID } from 'node:crypto';
import type { PocConfig } from './config';
import { step, type ProbeCheck, type StorageProbe } from './pocDiagnostics';

const TABLE = 'PocDiagnostics';
const CONTAINER = 'poc-diagnostics';

export function createAzureStorageProbe(poc: PocConfig): StorageProbe {
  const credential = new ManagedIdentityCredential({ clientId: poc.managedIdentityClientId });
  const blobChecks = async (label: string, account: string): Promise<ProbeCheck[]> => {
    const container = new BlobServiceClient(
      `https://${account}.blob.core.windows.net`,
      credential,
    ).getContainerClient(CONTAINER);
    const blob = container.getBlockBlobClient(`test-${randomUUID()}.txt`);
    const content = 'diagnostic POC MonPtiSéjour';
    return [
      await step(`${label} : conteneur`, () => container.createIfNotExists()),
      await step(`${label} : écriture blob`, () =>
        blob.upload(content, Buffer.byteLength(content)),
      ),
      await step(`${label} : lecture blob`, async () => {
        const text = (await blob.downloadToBuffer()).toString('utf8');
        if (text !== content) throw { code: 'CONTENT_MISMATCH' };
      }),
      await step(`${label} : suppression blob`, () => blob.delete()),
    ];
  };
  return {
    async run() {
      const table = new TableClient(
        `https://${poc.storageDataAccount}.table.core.windows.net`,
        TABLE,
        credential,
      );
      const rowKey = randomUUID();
      return [
        await step('métier : table', () => table.createTable()),
        await step('métier : écriture entité', () =>
          table.createEntity({ partitionKey: 'POC', rowKey, value: 'test' }),
        ),
        await step('métier : lecture entité', async () => {
          const e = await table.getEntity<{ value: string }>('POC', rowKey);
          if (e.value !== 'test') throw { code: 'CONTENT_MISMATCH' };
        }),
        await step('métier : suppression entité', () => table.deleteEntity('POC', rowKey)),
        ...(await blobChecks('métier', poc.storageDataAccount)),
        ...(await blobChecks('sauvegarde', poc.storageBackupAccount)),
      ];
    },
  };
}
