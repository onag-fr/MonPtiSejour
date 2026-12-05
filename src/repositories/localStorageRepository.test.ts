import { beforeEach, describe, expect, it } from 'vitest';
import {
  createLocalStorageRepository,
  preMigrationKey,
  STORAGE_KEY as key,
  type StorageLike,
} from './localStorageRepository';
import { SCHEMA_VERSION } from '../migrations';
import { defaults } from '../settings';
import { seed } from '../domain';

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
    expect(repo().save({ settings: defaults, bookings: seed })).toEqual({ ok: true });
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
    expect(repo(full).save({ settings: defaults, bookings: seed }).ok).toBe(false);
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
  it('démarre sur les données de démonstration sans données locales', () => {
    const r = repo().load();
    expect(r.ok && r.raw).toBeNull();
    expect(r.ok && r.data.bookings).toEqual(seed);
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
