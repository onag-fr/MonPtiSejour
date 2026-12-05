import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  key,
  load,
  parseBackup,
  persist,
  preMigrationKey,
  preserveBeforeMigration,
  readRaw,
  resetStorage,
  startup,
} from './backup';
import { SCHEMA_VERSION } from './migrations';
import { defaults } from './settings';
import { seed } from './domain';

let store: Map<string, string>;
beforeEach(() => {
  store = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
});
afterEach(() => vi.unstubAllGlobals());

const legacySeed = () => seed.map((r) => ({ ...r, id: Number(r.id) }));

describe('stockage local', () => {
  it('lit les anciennes données sans version et convertit les identifiants', () => {
    store.set(key, JSON.stringify({ settings: defaults, bookings: legacySeed() }));
    expect(load().bookings.map((r) => r.id)).toEqual(['1', '2', '3', '4', '5']);
  });

  it('ne réécrit rien à la lecture', () => {
    const raw = JSON.stringify({ settings: defaults, bookings: legacySeed() });
    store.set(key, raw);
    load();
    expect([...store.keys()]).toEqual([key]);
    expect(store.get(key)).toBe(raw);
  });

  it('enregistre au format courant sous la clé historique', () => {
    persist({ settings: defaults, bookings: seed });
    expect(JSON.parse(store.get(key)!)).toEqual({
      schemaVersion: SCHEMA_VERSION,
      settings: defaults,
      bookings: seed,
    });
    expect(load()).toEqual({ settings: defaults, bookings: seed });
  });

  it('conserve une copie avant migration sans jamais l’écraser', () => {
    expect(preserveBeforeMigration('ancien', 0)).toBe(true);
    expect(preserveBeforeMigration('autre', 0)).toBe(true);
    expect(store.get(preMigrationKey(0))).toBe('ancien');
  });

  it('signale l’échec de la copie si le quota est atteint', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {
        throw new DOMException('quota', 'QuotaExceededError');
      },
    });
    expect(preserveBeforeMigration('ancien', 0)).toBe(false);
  });

  it('refuse des données locales d’un format futur', () => {
    store.set(key, JSON.stringify({ schemaVersion: SCHEMA_VERSION + 1, settings: defaults }));
    expect(() => load()).toThrow('version plus récente');
  });
});

describe('sauvegardes', () => {
  it('restaure une sauvegarde au format 1 avec identifiants numériques', () => {
    const d = parseBackup(
      JSON.stringify({ schemaVersion: 1, settings: defaults, bookings: legacySeed() }),
    );
    expect(d.bookings).toEqual(seed);
  });

  it('restaure une sauvegarde au format courant', () => {
    const raw = JSON.stringify({
      schemaVersion: SCHEMA_VERSION,
      settings: defaults,
      bookings: seed,
    });
    expect(parseBackup(raw)).toEqual({ settings: defaults, bookings: seed });
  });

  it('refuse une sauvegarde sans version ou avec identifiants en double', () => {
    expect(() => parseBackup(JSON.stringify({ settings: defaults, bookings: seed }))).toThrow();
    const dup = [seed[0], { ...seed[1], id: seed[0].id }];
    expect(() =>
      parseBackup(JSON.stringify({ schemaVersion: 1, settings: defaults, bookings: dup })),
    ).toThrow();
  });
});

describe('démarrage et récupération (AUD-03)', () => {
  it('démarre sur les données de démonstration sans données locales', () => {
    const s = startup();
    expect(s.ok && s.stored.raw).toBeNull();
    expect(s.ok && s.stored.data.bookings).toEqual(seed);
  });

  it('signale un JSON corrompu sans modifier le stockage', () => {
    store.set(key, '{abc');
    const s = startup();
    expect(s.ok).toBe(false);
    expect(!s.ok && s.raw).toBe('{abc');
    expect(!s.ok && s.message).toContain('Données locales illisibles');
    expect([...store.entries()]).toEqual([[key, '{abc']]);
  });

  it('détaille les réservations invalides', () => {
    store.set(key, JSON.stringify({ settings: defaults, bookings: [null] }));
    const s = startup();
    expect(!s.ok && s.message).toBe('Données locales invalides.');
    expect(!s.ok && s.details[0]).toContain('Réservation n° 1');
  });

  it('gère un stockage inaccessible', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new DOMException('refusé', 'SecurityError');
      },
    });
    expect(startup()).toEqual({
      ok: false,
      raw: null,
      message: 'Stockage du navigateur inaccessible.',
      details: [],
    });
    expect(readRaw()).toBeNull();
  });

  it('réinitialise uniquement les données courantes', () => {
    store.set(key, '{abc');
    store.set(preMigrationKey(0), 'copie');
    resetStorage();
    expect([...store.keys()]).toEqual([preMigrationKey(0)]);
  });
});
