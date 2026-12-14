import { defaults } from '@monptisejour/shared/settings';
import { SCHEMA_VERSION } from '@monptisejour/shared/migrations';
import { analyzeContent, DataError, type Data } from '@monptisejour/shared/dataContent';
import {
  CONFLICT_MESSAGE,
  type DataRepository,
  type LoadResult,
  type SaveResult,
} from './dataRepository';

// Clé historique conservée pour préserver les données existantes.
export const STORAGE_KEY = 'lcds-host-manager-v1';
export const preMigrationKey = (from: number) => `${STORAGE_KEY}:avant-migration-format-${from}`;

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export type StorageEvents = {
  addEventListener(type: 'storage', listener: (e: StorageEvent) => void): void;
  removeEventListener(type: 'storage', listener: (e: StorageEvent) => void): void;
};

const STORAGE_ERROR = 'Stockage du navigateur inaccessible ou plein.';

/**
 * Révision d'un contenu enregistré : 0 si absent ou antérieur à V0.2.8.2, -1 si illisible
 * (toujours en conflit). Le champ `revision` est une métadonnée de stockage, ignorée par la
 * validation et absente des sauvegardes.
 */
export function revisionOf(raw: string | null): number {
  if (raw === null) return 0;
  try {
    const r = (JSON.parse(raw) as { revision?: unknown } | null)?.revision;
    return r === undefined ? 0 : Number.isSafeInteger(r) && (r as number) >= 0 ? (r as number) : -1;
  } catch {
    return -1;
  }
}

export type RepositoryOptions = {
  /** Clé de stockage ; la démonstration utilise une clé distincte des données réelles. */
  key?: string;
  /** Données d'une installation vide (AUD-05) : paramètres initiaux, aucune réservation. */
  initial?: () => Data;
};
export const emptyData = (): Data => ({ settings: structuredClone(defaults), bookings: [] });

/**
 * Dépôt LocalStorage. Stockage et événements sont résolus à chaque appel, ce qui permet
 * d'injecter des versions factices dans les tests.
 *
 * Limite : la lecture de la révision et l'écriture sont successives et synchrones ; une fenêtre
 * de course de quelques millisecondes subsiste entre deux onglets (Web Locks indisponible en
 * HTTP). Le contrôle définitif reviendra au backend.
 */
export function createLocalStorageRepository(
  storage: () => StorageLike = () => localStorage,
  events: () => StorageEvents = () => window,
  { key = STORAGE_KEY, initial = emptyData }: RepositoryOptions = {},
): DataRepository {
  const backupKey = (from: number) => `${key}:avant-migration-format-${from}`;
  /** Révision des données actuellement chargées dans cet onglet ; null avant toute lecture. */
  let known: number | null = null;
  const readRaw = () => {
    try {
      return storage().getItem(key);
    } catch {
      return null;
    }
  };
  return {
    load(): LoadResult {
      try {
        const raw = storage().getItem(key);
        if (!raw) {
          known = 0;
          return { ok: true, data: initial(), from: SCHEMA_VERSION, raw: null };
        }
        const { data, from } = analyzeContent(raw, false, 'Données locales');
        known = revisionOf(raw);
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
    save(d: Data, { force = false } = {}): SaveResult {
      try {
        const current = revisionOf(storage().getItem(key));
        if (!force && current !== known)
          return { ok: false, conflict: true, message: CONFLICT_MESSAGE };
        const revision = Math.max(current, known ?? 0) + 1;
        storage().setItem(
          key,
          JSON.stringify({
            schemaVersion: SCHEMA_VERSION,
            revision,
            settings: d.settings,
            bookings: d.bookings,
          }),
        );
        known = revision;
        return { ok: true };
      } catch {
        return { ok: false, conflict: false, message: STORAGE_ERROR };
      }
    },
    subscribe(listener: () => void) {
      const onStorage = (e: StorageEvent) => {
        // key null : stockage vidé (localStorage.clear) dans un autre onglet.
        if (e.key === key || e.key === null) listener();
      };
      events().addEventListener('storage', onStorage);
      return () => events().removeEventListener('storage', onStorage);
    },
    readRaw,
    reset(): SaveResult {
      try {
        storage().removeItem(key);
        known = 0;
        return { ok: true };
      } catch {
        return { ok: false, conflict: false, message: STORAGE_ERROR };
      }
    },
    preserveBeforeMigration(raw: string, from: number) {
      try {
        if (storage().getItem(backupKey(from)) === null) storage().setItem(backupKey(from), raw);
        return true;
      } catch {
        return false;
      }
    },
  };
}
