import { beforeEach, describe, expect, it } from 'vitest';
import {
  createLocalStorageRepository,
  preMigrationKey,
  STORAGE_KEY as key,
  revisionOf,
  type StorageEvents,
  type StorageLike,
} from './localStorageRepository';
import { SCHEMA_VERSION } from '@monptisejour/shared/migrations';
import { defaults } from '@monptisejour/shared/settings';
import { seed } from '@monptisejour/shared/domain';

let store: Map<string, string>;
const memory = (): StorageLike => ({
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => void store.set(k, v),
  removeItem: (k) => void store.delete(k),
});
const repo = (storage: () => StorageLike = memory) => createLocalStorageRepository(storage);
beforeEach(() => {
  store = new Map();
});

const legacySeed = () => seed.map((r) => ({ ...r, id: Number(r.id) }));

describe('lecture et écriture', () => {
  it('lit les anciennes données sans version et convertit les identifiants', () => {
    store.set(key, JSON.stringify({ settings: defaults, bookings: legacySeed() }));
    const r = repo().load();
    expect(r.ok && r.data.bookings.map((b) => b.id)).toEqual(['1', '2', '3', '4', '5']);
    expect(r.ok && r.from).toBe(0);
  });

  it('ne réécrit rien à la lecture', () => {
    const raw = JSON.stringify({ settings: defaults, bookings: legacySeed() });
    store.set(key, raw);
    repo().load();
    expect([...store.entries()]).toEqual([[key, raw]]);
  });

  it('enregistre au format courant sous la clé historique', () => {
    const r0 = repo();
    r0.load();
    expect(r0.save({ settings: defaults, bookings: seed })).toEqual({ ok: true });
    expect(JSON.parse(store.get(key)!)).toMatchObject({
      schemaVersion: SCHEMA_VERSION,
      settings: defaults,
      bookings: seed,
    });
    const r = repo().load();
    expect(r.ok && r.data).toEqual({ settings: defaults, bookings: seed });
  });

  it('signale un enregistrement impossible sans exception', () => {
    const full = () => ({
      ...memory(),
      setItem: () => {
        throw new DOMException('quota', 'QuotaExceededError');
      },
    });
    const r = repo(full);
    r.load();
    expect(r.save({ settings: defaults, bookings: seed })).toEqual({
      ok: false,
      conflict: false,
      message: 'Stockage du navigateur inaccessible ou plein.',
    });
  });

  it('refuse des données locales d’un format futur', () => {
    store.set(key, JSON.stringify({ schemaVersion: SCHEMA_VERSION + 1, settings: defaults }));
    const r = repo().load();
    expect(!r.ok && r.message).toContain('version plus récente');
  });
});

describe('copie avant migration', () => {
  it('conserve une copie sans jamais l’écraser', () => {
    expect(repo().preserveBeforeMigration('ancien', 0)).toBe(true);
    expect(repo().preserveBeforeMigration('autre', 0)).toBe(true);
    expect(store.get(preMigrationKey(0))).toBe('ancien');
  });

  it('signale l’échec de la copie si le quota est atteint', () => {
    const full = () => ({
      ...memory(),
      setItem: () => {
        throw new DOMException('quota', 'QuotaExceededError');
      },
    });
    expect(repo(full).preserveBeforeMigration('ancien', 0)).toBe(false);
  });
});

describe('démarrage et récupération (AUD-03)', () => {
  it('démarre sur une installation vide sans données locales (AUD-05)', () => {
    const r = repo().load();
    expect(r.ok && r.raw).toBeNull();
    expect(r.ok && r.data).toEqual({ settings: defaults, bookings: [] });
    expect([...store.keys()]).toEqual([]);
  });

  it('isole la démonstration : clé et données initiales distinctes', () => {
    store.set(
      key,
      JSON.stringify({ schemaVersion: SCHEMA_VERSION, settings: defaults, bookings: [] }),
    );
    const demo = createLocalStorageRepository(memory, undefined, {
      key: 'demo',
      initial: () => ({ settings: defaults, bookings: seed }),
    });
    const r = demo.load();
    expect(r.ok && r.data.bookings).toEqual(seed);
    expect(demo.save({ settings: defaults, bookings: seed.slice(1) }).ok).toBe(true);
    expect(JSON.parse(store.get(key)!).bookings).toEqual([]);
    expect(JSON.parse(store.get('demo')!).bookings).toHaveLength(4);
    expect(demo.preserveBeforeMigration('ancien', 0)).toBe(true);
    expect(store.has('demo:avant-migration-format-0')).toBe(true);
  });

  it('signale un JSON corrompu sans modifier le stockage', () => {
    store.set(key, '{abc');
    const r = repo().load();
    expect(r.ok).toBe(false);
    expect(!r.ok && r.raw).toBe('{abc');
    expect(!r.ok && r.message).toContain('Données locales illisibles');
    expect([...store.entries()]).toEqual([[key, '{abc']]);
  });

  it('détaille les réservations invalides', () => {
    store.set(key, JSON.stringify({ settings: defaults, bookings: [null] }));
    const r = repo().load();
    expect(!r.ok && r.message).toBe('Données locales invalides.');
    expect(!r.ok && r.details[0]).toContain('Réservation n° 1');
  });

  it('gère un stockage inaccessible', () => {
    const denied = () => ({
      ...memory(),
      getItem: () => {
        throw new DOMException('refusé', 'SecurityError');
      },
    });
    expect(repo(denied).load()).toEqual({
      ok: false,
      raw: null,
      message: 'Stockage du navigateur inaccessible.',
      details: [],
    });
    expect(repo(denied).readRaw()).toBeNull();
  });

  it('réinitialise uniquement les données courantes', () => {
    store.set(key, '{abc');
    store.set(preMigrationKey(0), 'copie');
    expect(repo().reset()).toEqual({ ok: true });
    expect([...store.keys()]).toEqual([preMigrationKey(0)]);
  });
});

describe('concurrence entre onglets (AUD-02)', () => {
  const data = (name: string) => ({
    settings: defaults,
    bookings: [{ ...seed[0], name }],
  });
  const tab = () => {
    const r = repo();
    expect(r.load().ok).toBe(true);
    return r;
  };

  it('refuse l’écriture d’un onglet resté sur des données anciennes', () => {
    const a = tab();
    const b = tab();
    expect(b.save(data('B')).ok).toBe(true);
    expect(a.save(data('A'))).toEqual({
      ok: false,
      conflict: true,
      message: expect.stringContaining('autre onglet'),
    });
    const r = tab().load();
    expect(r.ok && r.data.bookings[0].name).toBe('B');
  });

  it('autorise l’écriture après rechargement', () => {
    const a = tab();
    tab().save(data('B'));
    a.load();
    expect(a.save(data('A')).ok).toBe(true);
    expect(revisionOf(store.get(key)!)).toBe(2);
  });

  it('enchaîne les écritures d’un même onglet', () => {
    const a = tab();
    for (const n of ['1', '2', '3']) expect(a.save(data(n)).ok).toBe(true);
    expect(revisionOf(store.get(key)!)).toBe(3);
  });

  it('détecte une réinitialisation ou une restauration faite ailleurs', () => {
    const a = tab();
    a.save(data('A'));
    tab().reset();
    expect(a.save(data('A2')).ok).toBe(false);
  });

  it('accepte les données antérieures sans révision', () => {
    store.set(key, JSON.stringify({ schemaVersion: 2, settings: defaults, bookings: seed }));
    expect(tab().save(data('A')).ok).toBe(true);
    expect(revisionOf(store.get(key)!)).toBe(1);
  });

  it('refuse d’écrire sans lecture préalable, sauf écriture forcée', () => {
    store.set(key, '{abc');
    const r = repo();
    expect(r.load().ok).toBe(false);
    expect(r.save(data('X')).ok).toBe(false);
    expect(r.save(data('X'), { force: true }).ok).toBe(true);
    expect(tab().load().ok).toBe(true);
  });

  it('calcule la révision des contenus', () => {
    expect(revisionOf(null)).toBe(0);
    expect(revisionOf('{}')).toBe(0);
    expect(revisionOf('{"revision":4}')).toBe(4);
    for (const raw of ['{abc', '{"revision":-1}', '{"revision":"2"}', 'null'])
      expect(revisionOf(raw), raw).toBe(raw === 'null' ? 0 : -1);
  });

  it('prévient des modifications faites dans un autre onglet', () => {
    const target = new EventTarget();
    const events = () => target as unknown as StorageEvents;
    const r = createLocalStorageRepository(memory, events);
    const calls: string[] = [];
    const unsubscribe = r.subscribe(() => calls.push('changement'));
    const fire = (k: string | null) =>
      target.dispatchEvent(Object.assign(new Event('storage'), { key: k }));
    fire(key);
    fire(preMigrationKey(0));
    fire(null);
    unsubscribe();
    fire(key);
    expect(calls).toEqual(['changement', 'changement']);
  });
});
