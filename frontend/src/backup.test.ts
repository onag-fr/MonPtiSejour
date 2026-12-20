import { afterEach, describe, expect, it, vi } from 'vitest';
import { key, load, parseBackup } from './backup';
import { SCHEMA_VERSION } from '@monptisejour/shared/migrations';
import { defaults } from '@monptisejour/shared/settings';
import { seed } from '@monptisejour/shared/domain';

const legacySeed = () => seed.map((r) => ({ ...r, id: Number(r.id) }));

describe('compatibilité des scripts historiques', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('load() lit le stockage global sous la clé historique', () => {
    const raw = JSON.stringify({ settings: defaults, bookings: legacySeed() });
    vi.stubGlobal('localStorage', { getItem: (k: string) => (k === key ? raw : null) });
    expect(load().bookings).toEqual(seed);
  });

  it('load() lève une erreur si les données sont illisibles', () => {
    vi.stubGlobal('localStorage', { getItem: () => '{abc' });
    expect(() => load()).toThrow('Données locales illisibles');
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
    expect(parseBackup(raw)).toEqual({
      settings: defaults,
      bookings: seed,
      checklists: [],
      tasks: [],
    });
  });

  it('refuse une sauvegarde sans version ou avec identifiants en double', () => {
    expect(() => parseBackup(JSON.stringify({ settings: defaults, bookings: seed }))).toThrow();
    const dup = [seed[0], { ...seed[1], id: seed[0].id }];
    expect(() =>
      parseBackup(JSON.stringify({ schemaVersion: 1, settings: defaults, bookings: dup })),
    ).toThrow();
  });
});
