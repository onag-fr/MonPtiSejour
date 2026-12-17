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

    it('création exclusive avec métadonnées, liste par préfixe (V0.3.6.0)', async () => {
      const store = await create();
      await store.ensureContainer();
      const data = Buffer.from('{"a":1}');
      const meta = { sha256: 'abc', kind: 'daily' };
      expect(await store.create('daily/2026-12-17.json', data, 'application/json', meta)).toBe(
        true,
      );
      expect(await store.create('daily/2026-12-17.json', Buffer.from('x'), 'text/plain', {})).toBe(
        false,
      );
      expect(await store.get('daily/2026-12-17.json')).toEqual({
        data,
        contentType: 'application/json',
      });
      await store.create('daily/2026-12-16.json', data, 'application/json', meta);
      await store.create('manual/a.json', data, 'application/json', {});
      expect(await store.list('daily/')).toEqual([
        { name: 'daily/2026-12-16.json', size: data.length, metadata: meta },
        { name: 'daily/2026-12-17.json', size: data.length, metadata: meta },
      ]);
      expect((await store.list('')).length).toBe(3);
      expect(await store.list('monthly/')).toEqual([]);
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
      backupAccount: 'stsauvegarde',
      managedIdentityClientId: '99999999-8888-4777-8666-555555555555',
    });
    expect(container.url).toBe('https://stcompte.blob.core.windows.net/assets');
    expect(containerName({ kind: 'azurite', tablePrefix: 'dev' })).toBe('devassets');
  });

  it('sauvegardes dans le compte de sauvegarde (AB11)', () => {
    const container = createContainerClient(
      {
        kind: 'azure',
        tablePrefix: '',
        dataAccount: 'stcompte',
        backupAccount: 'stsauvegarde',
        managedIdentityClientId: '99999999-8888-4777-8666-555555555555',
      },
      'backups',
    );
    expect(container.url).toBe('https://stsauvegarde.blob.core.windows.net/backups');
  });

  it('création : erreur autre que « existe déjà » propagée', async () => {
    const failing = {
      getBlockBlobClient: () => ({
        uploadData: async () => {
          throw Object.assign(new Error('refus'), { statusCode: 403 });
        },
      }),
    } as never;
    await expect(
      new AzureBlobStore(failing).create('x', Buffer.alloc(0), 'text/plain', {}),
    ).rejects.toThrow('refus');
  });

  it('liste : taille et métadonnées absentes remplacées par des valeurs neutres', async () => {
    const odd = {
      listBlobsFlat: async function* () {
        yield { name: 'b', properties: {} };
        yield { name: 'a', properties: { contentLength: 2 }, metadata: { k: 'v' } };
      },
    } as never;
    expect(await new AzureBlobStore(odd).list('')).toEqual([
      { name: 'a', size: 2, metadata: { k: 'v' } },
      { name: 'b', size: 0, metadata: {} },
    ]);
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
