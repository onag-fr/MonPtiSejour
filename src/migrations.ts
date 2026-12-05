import { migrateSettings, type Settings } from './settings';

/**
 * Version du format des données (LocalStorage et sauvegardes JSON), indépendante de la
 * version applicative.
 * - 0 : données locales antérieures à V0.2.8.1, sans `schemaVersion` (contenu identique à la v1).
 * - 1 : sauvegardes JSON jusqu'à V0.2.8.0 ; identifiants de réservation numériques, paramètres
 *   parfois sans `children` (avant V0.2.7.2) ni `options` (avant V0.2.7.4).
 * - 2 : identifiants de réservation textuels ; paramètres complets.
 */
export const SCHEMA_VERSION = 2;

type Rec = Record<string, unknown>;
export const isRecord = (v: unknown): v is Rec =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export type MigrationResult = { ok: true; value: Rec; from: number } | { ok: false; error: string };

const steps: Record<number, (d: Rec) => Rec> = {
  0: (d) => d,
  1: (d) => ({
    ...d,
    settings: isRecord(d.settings) ? migrateSettings(d.settings as Settings) : d.settings,
    // Conversion déterministe et réversible : 1796463324415 devient '1796463324415'.
    bookings: Array.isArray(d.bookings)
      ? d.bookings.map((b) =>
          isRecord(b) && typeof b.id === 'number' && Number.isSafeInteger(b.id) && b.id > 0
            ? { ...b, id: String(b.id) }
            : b,
        )
      : d.bookings,
  }),
};

/**
 * Amène des données lues (LocalStorage ou sauvegarde) au format courant, étape par étape,
 * sans modifier l'objet reçu. Le résultat doit ensuite être validé.
 */
export function migrate(input: unknown, { requireVersion = false } = {}): MigrationResult {
  if (!isRecord(input)) return { ok: false, error: 'Format de données non reconnu.' };
  const { schemaVersion, ...rest } = input;
  if (schemaVersion === undefined && requireVersion)
    return { ok: false, error: 'Version du format de sauvegarde absente.' };
  const from = schemaVersion === undefined ? 0 : schemaVersion;
  if (typeof from !== 'number' || !Number.isInteger(from) || from < 0)
    return { ok: false, error: 'Version du format de sauvegarde invalide.' };
  if (from > SCHEMA_VERSION)
    return {
      ok: false,
      error: `Données créées par une version plus récente de l’application (format ${from}).`,
    };
  let value: Rec = rest;
  for (let v = from; v < SCHEMA_VERSION; v++) value = steps[v](value);
  return { ok: true, value, from };
}
