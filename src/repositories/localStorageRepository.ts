import { seed } from '../domain';
import { defaults } from '../settings';
import { SCHEMA_VERSION } from '../migrations';
import { analyzeContent, DataError, type Data } from '../dataContent';
import type { DataRepository, LoadResult, SaveResult } from './dataRepository';

// Clé historique conservée pour préserver les données existantes.
export const STORAGE_KEY = 'lcds-host-manager-v1';
export const preMigrationKey = (from: number) => `${STORAGE_KEY}:avant-migration-format-${from}`;

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const STORAGE_ERROR = 'Stockage du navigateur inaccessible ou plein.';

/**
 * Dépôt LocalStorage. Le stockage est résolu à chaque appel, ce qui permet d'injecter un
 * stockage factice dans les tests.
 */
export function createLocalStorageRepository(
  storage: () => StorageLike = () => localStorage,
): DataRepository {
  const readRaw = () => {
    try {
      return storage().getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  };
  return {
    load(): LoadResult {
      try {
        const raw = storage().getItem(STORAGE_KEY);
        if (!raw)
          return {
            ok: true,
            data: { settings: structuredClone(defaults), bookings: structuredClone(seed) },
            from: SCHEMA_VERSION,
            raw: null,
          };
        const { data, from } = analyzeContent(raw, false, 'Données locales');
        return { ok: true, data, from, raw };
      } catch (e) {
        return {
          ok: false,
          raw: readRaw(),
          message: e instanceof DataError ? e.message : 'Stockage du navigateur inaccessible.',
          details: e instanceof DataError ? e.details : [],
        };
      }
    },
    save(d: Data): SaveResult {
      try {
        storage().setItem(
          STORAGE_KEY,
          JSON.stringify({
            schemaVersion: SCHEMA_VERSION,
            settings: d.settings,
            bookings: d.bookings,
          }),
        );
        return { ok: true };
      } catch {
        return { ok: false, message: STORAGE_ERROR };
      }
    },
    readRaw,
    reset(): SaveResult {
      try {
        storage().removeItem(STORAGE_KEY);
        return { ok: true };
      } catch {
        return { ok: false, message: STORAGE_ERROR };
      }
    },
    preserveBeforeMigration(raw: string, from: number) {
      try {
        if (storage().getItem(preMigrationKey(from)) === null)
          storage().setItem(preMigrationKey(from), raw);
        return true;
      } catch {
        return false;
      }
    },
  };
}
