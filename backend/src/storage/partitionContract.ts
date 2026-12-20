/**
 * Contrat commun des partitions (V0.3.3.0) : exécuté contre la mémoire et contre Azurite, il
 * garantit que le dépôt en mémoire des tests unitaires se comporte comme Azure Table Storage.
 */
import { describe, expect, it } from 'vitest';
import {
  EntityValidationError,
  MAX_TRANSACTION_OPERATIONS,
  type PartitionStore,
  StorageConflictError,
} from './partitionStore';

export function describePartitionContract(name: string, create: () => Promise<PartitionStore>) {
  describe(`contrat de partition : ${name}`, () => {
    it('création, lecture, liste ; valeur absente non stockée', async () => {
      const p = await create();
      expect(await p.list()).toEqual([]);
      expect(await p.get('A')).toBeNull();
      await p.ensureTable();
      await p.ensureTable();
      expect(await p.get('A')).toBeNull();
      await p.transact([
        {
          kind: 'create',
          rowKey: 'A',
          properties: { texte: 'é', n: 12900, b: false, vide: undefined },
        },
        { kind: 'create', rowKey: 'B', properties: { n: 0 } },
      ]);
      const a = await p.get('A');
      expect(a?.properties).toEqual({ texte: 'é', n: 12900, b: false });
      expect(a?.etag).toBeTruthy();
      expect((await p.list()).map((e) => e.rowKey).sort()).toEqual(['A', 'B']);
    });

    it('lecture par projection : propriétés demandées seulement, clés et ETag conservés', async () => {
      const p = await create();
      await p.ensureTable();
      await p.transact([
        { kind: 'create', rowKey: 'P1', properties: { a: 1, b: 'texte', c: true } },
        { kind: 'create', rowKey: 'P2', properties: { a: 2 } },
      ]);
      const list = (await p.list(['a', 'c'])).sort((x, y) => x.rowKey.localeCompare(y.rowKey));
      expect(list.map((e) => [e.rowKey, e.properties])).toEqual([
        ['P1', { a: 1, c: true }],
        ['P2', { a: 2 }],
      ]);
      expect(list.every((e) => !!e.etag)).toBe(true);
    });

    it('remplacement conditionnel : nouvel ETag, 412 si périmé, propriétés retirées', async () => {
      const p = await create();
      await p.ensureTable();
      await p.transact([{ kind: 'create', rowKey: 'M', properties: { v: 1, x: 'a' } }]);
      const before = (await p.get('M'))!;
      await p.transact([{ kind: 'replace', rowKey: 'M', properties: { v: 2 }, etag: before.etag }]);
      const after = (await p.get('M'))!;
      expect(after.properties).toEqual({ v: 2 });
      expect(after.etag).not.toBe(before.etag);
      await expect(
        p.transact([{ kind: 'replace', rowKey: 'M', properties: { v: 3 }, etag: before.etag }]),
      ).rejects.toEqual(new StorageConflictError('precondition'));
      expect((await p.get('M'))!.properties).toEqual({ v: 2 });
    });

    it('atomicité : un conflit annule toute la transaction', async () => {
      const p = await create();
      await p.ensureTable();
      await p.transact([{ kind: 'create', rowKey: 'X', properties: { v: 1 } }]);
      await expect(
        p.transact([
          { kind: 'create', rowKey: 'Y', properties: { v: 1 } },
          { kind: 'create', rowKey: 'X', properties: { v: 2 } },
        ]),
      ).rejects.toEqual(new StorageConflictError('exists'));
      expect(await p.get('Y')).toBeNull();
      expect((await p.get('X'))!.properties).toEqual({ v: 1 });
    });

    it('remplacement sans ETag : création ou écrasement ; ETag sur entité absente : refus', async () => {
      const p = await create();
      await p.ensureTable();
      await p.transact([{ kind: 'replace', rowKey: 'U', properties: { v: 1 } }]);
      await p.transact([{ kind: 'replace', rowKey: 'U', properties: { v: 2 } }]);
      expect((await p.get('U'))!.properties).toEqual({ v: 2 });
      await expect(
        p.transact([{ kind: 'replace', rowKey: 'absent', properties: {}, etag: 'W/"x"' }]),
      ).rejects.toBeInstanceOf(StorageConflictError);
    });

    it(`transaction de ${MAX_TRANSACTION_OPERATIONS} opérations ; au-delà, refus avant écriture`, async () => {
      const p = await create();
      await p.ensureTable();
      const ops = (n: number, prefix: string) =>
        Array.from({ length: n }, (_, i) => ({
          kind: 'create' as const,
          rowKey: `${prefix}${i}`,
          properties: { i },
        }));
      await p.transact(ops(MAX_TRANSACTION_OPERATIONS, 'L'));
      expect((await p.list()).length).toBe(MAX_TRANSACTION_OPERATIONS);
      await expect(p.transact(ops(MAX_TRANSACTION_OPERATIONS + 1, 'Z'))).rejects.toBeInstanceOf(
        EntityValidationError,
      );
    });

    it('entités refusées avant écriture : clé interdite, texte trop long, doublon, vide', async () => {
      const p = await create();
      await p.ensureTable();
      const refused = async (ops: Parameters<PartitionStore['transact']>[0]) => {
        await expect(p.transact(ops)).rejects.toBeInstanceOf(EntityValidationError);
      };
      await refused([{ kind: 'create', rowKey: 'a/b', properties: {} }]);
      await refused([{ kind: 'create', rowKey: 'T', properties: { t: 'x'.repeat(32_001) } }]);
      await refused([
        { kind: 'create', rowKey: 'D', properties: {} },
        { kind: 'replace', rowKey: 'D', properties: {} },
      ]);
      await refused([]);
      expect(await p.list()).toEqual([]);
    });

    it('texte à la limite de 32 000 caractères accepté', async () => {
      const p = await create();
      await p.ensureTable();
      await p.transact([{ kind: 'create', rowKey: 'T', properties: { t: 'é'.repeat(32_000) } }]);
      expect(((await p.get('T'))!.properties.t as string).length).toBe(32_000);
    });

    it('suppression conditionnelle (V0.3.4.0) : atomique avec le marqueur, 412 si périmée', async () => {
      const p = await create();
      await p.ensureTable();
      await p.transact([
        { kind: 'create', rowKey: 'R', properties: { v: 1 } },
        { kind: 'create', rowKey: 'MARQUEUR', properties: { version: 1 } },
      ]);
      const r = (await p.get('R'))!;
      const marker = (await p.get('MARQUEUR'))!;
      // ETag périmé : rien n'est supprimé, le marqueur n'est pas modifié.
      await p.transact([{ kind: 'replace', rowKey: 'R', properties: { v: 2 }, etag: r.etag }]);
      await expect(
        p.transact([
          { kind: 'delete', rowKey: 'R', etag: r.etag },
          { kind: 'replace', rowKey: 'MARQUEUR', properties: { version: 2 }, etag: marker.etag },
        ]),
      ).rejects.toEqual(new StorageConflictError('precondition'));
      expect((await p.get('MARQUEUR'))!.properties).toEqual({ version: 1 });
      const current = (await p.get('R'))!;
      await p.transact([
        { kind: 'delete', rowKey: 'R', etag: current.etag },
        { kind: 'replace', rowKey: 'MARQUEUR', properties: { version: 2 }, etag: marker.etag },
      ]);
      expect(await p.get('R')).toBeNull();
      expect((await p.get('MARQUEUR'))!.properties).toEqual({ version: 2 });
      await expect(
        p.transact([{ kind: 'delete', rowKey: 'R', etag: current.etag }]),
      ).rejects.toEqual(new StorageConflictError('not-found'));
    });
  });
}
