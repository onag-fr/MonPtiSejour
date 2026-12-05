import { type Booking, seed } from './domain';
import {
  defaults,
  validSettings,
  migrateSettings,
  validOptionIds,
  type Settings,
} from './settings';
export type Data = {
  settings: Settings;
  bookings: Booking[];
};
export const key = 'lcds-host-manager-v1';
export function validData(d: Data) {
  return (
    !!d &&
    validSettings(d.settings) &&
    Array.isArray(d.bookings) &&
    new Set(d.bookings.map((r) => r.id)).size === d.bookings.length &&
    d.bookings.every(
      (r) =>
        r &&
        Number.isSafeInteger(r.id) &&
        r.id > 0 &&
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
export function load(): Data {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const d = JSON.parse(raw);
      if (d?.settings) d.settings = migrateSettings(d.settings);
      if (validData(d)) return d;
      throw Error('Données locales invalides');
    }
  } catch (e) {
    throw e;
  }
  return { settings: structuredClone(defaults), bookings: structuredClone(seed) };
}
export function persist(d: Data) {
  localStorage.setItem(key, JSON.stringify(d));
}
export function downloadBackup(d: Data) {
  const url = URL.createObjectURL(
    new Blob(
      [JSON.stringify({ schemaVersion: 1, createdAt: new Date().toISOString(), ...d }, null, 2)],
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
  const d = JSON.parse(raw);
  if (d?.settings) d.settings = migrateSettings(d.settings);
  if (d.schemaVersion !== 1 || !validData(d)) throw Error('Sauvegarde invalide ou incompatible.');
  return { settings: d.settings, bookings: d.bookings };
}
