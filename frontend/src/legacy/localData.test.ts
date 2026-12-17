import { describe, expect, it, vi } from 'vitest';
import {
  legacyEntries,
  legacyLabel,
  legacyRaw,
  type LegacyStorage,
  removeLegacy,
  STORAGE_KEY,
} from './localData';

/** Stockage simulé du navigateur. */
function memory(initial: Record<string, string>) {
  const store = new Map(Object.entries(initial));
  const storage = (): LegacyStorage => ({
    get length() {
      return store.size;
    },
    key: (i) => [...store.keys()][i] ?? null,
    getItem: (k) => store.get(k) ?? null,
    removeItem: (k) => void store.delete(k),
  });
  return { store, storage };
}
const broken = (): LegacyStorage => {
  throw new Error('stockage inaccessible');
};

describe('anciennes données du navigateur (V0.4.6.0, D4 et D5)', () => {
  it('libellés de chaque clé historique', () => {
    expect(legacyLabel(STORAGE_KEY)).toBe('Données de l’application');
    expect(legacyLabel(STORAGE_KEY + ':demonstration')).toBe('Démonstration');
    expect(legacyLabel(STORAGE_KEY + ':serveur')).toBe('Essais du mode serveur (V0.4.2 à V0.4.5)');
    expect(legacyLabel(STORAGE_KEY + ':avant-migration-format-2')).toBe(
      'Copie avant migration (format 2)',
    );
    expect(legacyLabel(STORAGE_KEY + ':autre')).toBe('Autres données de l’application');
  });

  it('clés de l’application seules, triées, avec le nombre de réservations', () => {
    const { storage } = memory({
      [STORAGE_KEY + ':serveur']: JSON.stringify({ bookings: [{}, {}] }),
      'autre-application': '{}',
      [STORAGE_KEY]: JSON.stringify({ settings: {}, bookings: [{}] }),
      [STORAGE_KEY + ':avant-migration-format-1']: '{illisible',
      [STORAGE_KEY + 'sans-separateur']: '{}',
    });
    expect(legacyEntries(storage).map((e) => [e.key, e.reservations])).toEqual([
      [STORAGE_KEY, 1],
      [STORAGE_KEY + ':avant-migration-format-1', null],
      [STORAGE_KEY + ':serveur', 2],
    ]);
    expect(legacyEntries(() => memory({ [STORAGE_KEY]: '{}' }).storage())[0].reservations).toBe(
      null,
    );
    expect(legacyRaw(STORAGE_KEY + ':serveur', storage)).toContain('bookings');
  });

  it('suppression limitée aux clés de l’application ; stockage inaccessible sans erreur', () => {
    const { store, storage } = memory({ [STORAGE_KEY]: '{}', 'autre-application': '{}' });
    expect(removeLegacy([STORAGE_KEY, 'autre-application'], storage)).toBe(true);
    expect([...store.keys()]).toEqual(['autre-application']);
    expect(legacyEntries(broken)).toEqual([]);
    expect(legacyRaw(STORAGE_KEY, broken)).toBeNull();
    expect(removeLegacy([STORAGE_KEY], broken)).toBe(false);
  });

  it('stockage du navigateur par défaut', () => {
    const { store, storage } = memory({ [STORAGE_KEY]: JSON.stringify({ bookings: [] }) });
    vi.stubGlobal('localStorage', storage());
    try {
      expect(legacyEntries().map((e) => e.reservations)).toEqual([0]);
      expect(legacyRaw(STORAGE_KEY)).toContain('bookings');
      expect(removeLegacy([STORAGE_KEY])).toBe(true);
      expect(store.size).toBe(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
