/**
 * Anciennes données du navigateur (avant V0.4.6.0, décisions D4 et D5) : lecture seule et
 * suppression sur action explicite. L'application n'écrit plus aucune donnée métier dans le
 * navigateur ; ces fonctions servent à la purge (rubrique Sauvegarde) et à l'assertion
 * historique de lecture (`backup.load`).
 */

/** Clé historique des données locales (V0.2.x à V0.4.5). */
export const STORAGE_KEY = 'lcds-host-manager-v1';

export type LegacyStorage = Pick<Storage, 'length' | 'key' | 'getItem' | 'removeItem'>;
export type LegacyEntry = {
  key: string;
  label: string;
  raw: string;
  /** Nombre de réservations ; null si le contenu est illisible. */
  reservations: number | null;
};

/** Libellé d'une clé : données, démonstration, mode serveur (0.4.2), copie avant migration. */
export function legacyLabel(key: string): string {
  if (key === STORAGE_KEY) return 'Données de l’application';
  const suffix = key.slice(STORAGE_KEY.length + 1);
  if (suffix === 'demonstration') return 'Démonstration';
  if (suffix === 'serveur') return 'Essais du mode serveur (V0.4.2 à V0.4.5)';
  const format = /^avant-migration-format-(\d+)$/.exec(suffix);
  if (format) return `Copie avant migration (format ${format[1]})`;
  return 'Autres données de l’application';
}

const isLegacyKey = (key: string) => key === STORAGE_KEY || key.startsWith(STORAGE_KEY + ':');

function count(raw: string): number | null {
  try {
    const bookings = (JSON.parse(raw) as { bookings?: unknown } | null)?.bookings;
    return Array.isArray(bookings) ? bookings.length : null;
  } catch {
    return null;
  }
}

/** Anciennes données présentes, dans l'ordre des clés ; aucune si le stockage est inaccessible. */
export function legacyEntries(storage: () => LegacyStorage = () => localStorage): LegacyEntry[] {
  try {
    const s = storage();
    const keys: string[] = [];
    for (let i = 0; i < s.length; i++) {
      const k = s.key(i);
      if (k !== null && isLegacyKey(k)) keys.push(k);
    }
    return keys.sort().flatMap((key) => {
      const raw = s.getItem(key);
      return raw === null ? [] : [{ key, label: legacyLabel(key), raw, reservations: count(raw) }];
    });
  } catch {
    return [];
  }
}

/** Contenu brut d'une clé, null si absent ou inaccessible. */
export function legacyRaw(key: string, storage: () => LegacyStorage = () => localStorage) {
  try {
    return storage().getItem(key);
  } catch {
    return null;
  }
}

/** Supprime les clés données ; false si le stockage est inaccessible. */
export function removeLegacy(keys: string[], storage: () => LegacyStorage = () => localStorage) {
  try {
    const s = storage();
    for (const k of keys) if (isLegacyKey(k)) s.removeItem(k);
    return true;
  } catch {
    return false;
  }
}
