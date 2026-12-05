import { type Booking, seed } from './domain';
import { defaults, validSettings, validOptionIds, type Settings } from './settings';
import { migrate, SCHEMA_VERSION } from './migrations';
export type Data = {
  settings: Settings;
  bookings: Booking[];
};
// Clé historique conservée pour préserver les données existantes.
export const key = 'lcds-host-manager-v1';
export const preMigrationKey = (from: number) => `${key}:avant-migration-format-${from}`;
export const validBookingId = (id: unknown) =>
  typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id);
export function validData(d: Data) {
  return (
    !!d &&
    validSettings(d.settings) &&
    Array.isArray(d.bookings) &&
    new Set(d.bookings.map((r) => r.id)).size === d.bookings.length &&
    d.bookings.every(
      (r) =>
        r &&
        validBookingId(r.id) &&
        [
          'name',
          'platform',
          'start',
          'end',
          'arrival',
          'departure',
          'reference',
          'welcome',
          'notes',
        ].every((k) => typeof r[k as keyof Booking] === 'string') &&
        validOptionIds(r.optionIds, d.settings.options) &&
        d.settings.platforms.some((p) => p.id === r.platform) &&
        [r.start, r.end].every(
          (v) =>
            /^\d{4}-\d{2}-\d{2}$/.test(v) &&
            Number.isFinite(Date.parse(v)) &&
            new Date(v).toISOString().slice(0, 10) === v,
        ) &&
        r.end > r.start &&
        [r.arrival, r.departure].every((v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v)) &&
        [r.adults, r.children, r.babies].every((v) => Number.isInteger(v) && v >= 0) &&
        (r.vehicleCount == null || (Number.isInteger(r.vehicleCount) && r.vehicleCount >= 0)),
    )
  );
}
export type StoredData = {
  data: Data;
  /** Version du format lue avant migration ; égale à SCHEMA_VERSION si aucune migration. */
  from: number;
  /** Contenu brut lu, null si aucune donnée locale. */
  raw: string | null;
};
/** Lit et migre les données locales sans rien écrire. Lève une erreur si elles sont invalides. */
export function readStorage(): StoredData {
  const raw = localStorage.getItem(key);
  if (!raw)
    return {
      data: { settings: structuredClone(defaults), bookings: structuredClone(seed) },
      from: SCHEMA_VERSION,
      raw: null,
    };
  const m = migrate(JSON.parse(raw));
  if (!m.ok) throw Error(m.error);
  const d = m.value as Data;
  if (!validData(d)) throw Error('Données locales invalides');
  return { data: { settings: d.settings, bookings: d.bookings }, from: m.from, raw };
}
export function load(): Data {
  return readStorage().data;
}
/**
 * Conserve une copie du contenu brut avant sa première réécriture au nouveau format.
 * Ne remplace jamais une copie existante. Retourne false si la copie n'a pas pu être écrite
 * (quota du navigateur atteint, par exemple).
 */
export function preserveBeforeMigration(raw: string, from: number) {
  try {
    if (localStorage.getItem(preMigrationKey(from)) === null)
      localStorage.setItem(preMigrationKey(from), raw);
    return true;
  } catch {
    return false;
  }
}
export function persist(d: Data) {
  localStorage.setItem(
    key,
    JSON.stringify({ schemaVersion: SCHEMA_VERSION, settings: d.settings, bookings: d.bookings }),
  );
}
export function downloadBackup(d: Data) {
  const url = URL.createObjectURL(
    new Blob(
      [
        JSON.stringify(
          {
            schemaVersion: SCHEMA_VERSION,
            createdAt: new Date().toISOString(),
            settings: d.settings,
            bookings: d.bookings,
          },
          null,
          2,
        ),
      ],
      { type: 'application/json' },
    ),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = 'MonPtiSejour-Backup-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function parseBackup(raw: string): Data {
  const m = migrate(JSON.parse(raw), { requireVersion: true });
  if (!m.ok || !validData(m.value as Data)) throw Error('Sauvegarde invalide ou incompatible.');
  const d = m.value as Data;
  return { settings: d.settings, bookings: d.bookings };
}
