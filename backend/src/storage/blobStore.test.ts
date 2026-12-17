/**
 * Contrat commun des conteneurs Blob (V0.3.5.0) : exécuté contre la mémoire et contre Azurite,
 * pour que le stockage en mémoire des tests unitaires se comporte comme Azure Blob Storage.
 */
import { afterAll, describe, expect, it } from 'vitest';
import { azuriteStorage } from '../testing/azurite';
import {
  AzureBlobStore,
  type BlobStore,
  containerName,
  createContainerClient,
  MemoryBlobStore,
} from './blobStore';

function describeBlobContract(name: string, create: () => Promise<BlobStore>) {
  describe(`contrat de conteneur Blob : ${name}`, () => {
    it('écriture, lecture avec le type, remplacement, suppression idempotente', async () => {
      const store = await create();
      await store.ensureContainer();
      await store.ensureContainer();
      expect(await store.get('logo-a')).toBeNull();
      const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
      await store.put('logo-a', png, 'image/png');
      expect(await store.get('logo-a')).toEqual({ data: png, contentType: 'image/png' });
      const jpeg = Buffer.from([0xff, 0xd8, 0xff, 9]);
      await store.put('logo-a', jpeg, 'image/jpeg');
      expect(await store.get('logo-a')).toEqual({ data: jpeg, contentType: 'image/jpeg' });
      await store.delete('logo-a');
      await store.delete('logo-a');
      expect(await store.get('logo-a')).toBeNull();
    });
  });
}

describeBlobContract('mémoire', async () => new MemoryBlobStore());

const cleanups: (() => Promise<void>)[] = [];
describeBlobContract('Azure Blob Storage (Azurite)', async () => {
  const { storage, cleanup } = await azuriteStorage([]);
  const container = createContainerClient(storage);
  cleanups.push(async () => {
    await container.deleteIfExists();
    await cleanup();
  });
  return new AzureBlobStore(container);
});
afterAll(async () => {
  for (const c of cleanups) await c();
});

describe('conteneur Azure (production)', () => {
  it('compte par identité managée, conteneur privé préfixé', () => {
    const container = createContainerClient({
      kind: 'azure',
      tablePrefix: '',
      dataAccount: 'stcompte',
      managedIdentityClientId: '99999999-8888-4777-8666-555555555555',
    });
    expect(container.url).toBe('https://stcompte.blob.core.windows.net/assets');
    expect(containerName({ kind: 'azurite', tablePrefix: 'dev' })).toBe('devassets');
  });

  it('erreur autre que « absent » : propagée', async () => {
    const failing = {
      getBlockBlobClient: () => ({
        getProperties: async () => {
          throw Object.assign(new Error('refus'), { statusCode: 403 });
        },
        downloadToBuffer: async () => Buffer.alloc(0),
      }),
    } as never;
    await expect(new AzureBlobStore(failing).get('x')).rejects.toThrow('refus');
  });

  it('blob sans type enregistré : type générique ; erreur qui n’est pas un objet : propagée', async () => {
    const untyped = {
      getBlockBlobClient: () => ({
        getProperties: async () => ({}),
        downloadToBuffer: async () => Buffer.from('x'),
      }),
    } as never;
    expect(await new AzureBlobStore(untyped).get('x')).toEqual({
      data: Buffer.from('x'),
      contentType: 'application/octet-stream',
    });
    const odd = {
      getBlockBlobClient: () => ({
        getProperties: async () => {
          throw 'panne';
        },
        downloadToBuffer: async () => Buffer.alloc(0),
      }),
    } as never;
    await expect(new AzureBlobStore(odd).get('x')).rejects.toBe('panne');
  });
});
