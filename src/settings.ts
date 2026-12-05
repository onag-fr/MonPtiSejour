import { LIMITS } from './limits';
export type PlatformConfig = {
  id: string;
  name: string;
  color: string;
  active: boolean;
  managementUrl?: string;
};
export type AccommodationOption = {
  id: string;
  name: string;
  active: boolean;
};
export const defaults = {
  appName: 'MonPtiSéjour',
  options: [] as AccommodationOption[],
  propertyName: 'Les Chambres des Secrets',
  logo: '',
  capacity: 8,
  adults: 7,
  children: 8,
  babies: 7,
  vehicles: 5,
  minNights: 2,
  arrival: '16:00',
  departure: '11:00',
  prep: 180,
  primary: '#52715f',
  nav: '#24332c',
  platforms: [
    { id: 'Airbnb', name: 'Airbnb', color: '#ff5a5f', active: true },
    { id: 'Booking', name: 'Booking', color: '#003580', active: true },
    { id: 'Direct', name: 'Direct', color: '#52715f', active: true },
  ] as PlatformConfig[],
};
export type Settings = typeof defaults;
export let settings: Settings = structuredClone(defaults);
// Paramètres obligatoires pour TypeScript ; repli global réservé aux scripts historiques (AUD-09).
export const platformName = (id: string, s: Settings) =>
  (s ?? settings).platforms.find((p) => p.id === id)?.name ?? id;
export const platformColor = (id: string, s: Settings) =>
  (s ?? settings).platforms.find((p) => p.id === id)?.color ?? '#64748b';
export function safeManagementUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const v = value.trim();
  if (!/^https?:\/\//i.test(v)) return '';
  try {
    const u = new URL(v);
    return u.hostname && !u.username && !u.password ? u.href : '';
  } catch {
    return '';
  }
}
export function validManagementUrl(value: unknown) {
  return (
    value === undefined ||
    (typeof value === 'string' &&
      value.length <= LIMITS.url &&
      (!value.trim() || !!safeManagementUrl(value)))
  );
}
const validName = (v: unknown) => typeof v === 'string' && !!v.trim() && v.length <= LIMITS.name;
export function validSettings(s: Settings) {
  return (
    !!s &&
    typeof s === 'object' &&
    validName(s.appName) &&
    validName(s.propertyName) &&
    typeof s.logo === 'string' &&
    (!s.logo || /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s.logo)) &&
    s.logo.length < 3000000 &&
    [s.capacity, s.adults, s.children, s.babies, s.vehicles, s.minNights, s.prep].every(
      (n) => Number.isInteger(n) && n >= 0 && n <= 1000,
    ) &&
    s.capacity >= 1 &&
    s.adults >= 1 &&
    s.adults <= s.capacity &&
    s.children <= s.capacity &&
    s.minNights >= 1 &&
    [s.arrival, s.departure].every((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)) &&
    [s.primary, s.nav].every((c) => /^#[0-9a-f]{6}$/i.test(c)) &&
    validOptions(s.options) &&
    Array.isArray(s.platforms) &&
    s.platforms.length <= LIMITS.platforms &&
    s.platforms.every(
      (p) =>
        !!p &&
        typeof p.id === 'string' &&
        !!p.id &&
        p.id.length <= LIMITS.id &&
        validName(p.name) &&
        typeof p.active === 'boolean' &&
        validManagementUrl(p.managementUrl) &&
        /^#[0-9a-f]{6}$/i.test(p.color),
    ) &&
    new Set(s.platforms.map((p) => p.id)).size === s.platforms.length &&
    new Set(s.platforms.map((p) => p.name.trim().toLowerCase())).size === s.platforms.length
  );
}
export function applySettings(s: Settings) {
  settings = s;
}
export function migrateSettings(s: Settings): Settings {
  return s
    ? {
        ...s,
        children: s.children === undefined ? s.capacity : s.children,
        options: s.options === undefined ? [] : s.options,
      }
    : s;
}
export function validOptions(opts: AccommodationOption[]) {
  return (
    Array.isArray(opts) &&
    opts.length <= LIMITS.options &&
    opts.every(
      (o) =>
        o &&
        typeof o.id === 'string' &&
        !!o.id &&
        o.id.length <= LIMITS.id &&
        validName(o.name) &&
        typeof o.active === 'boolean',
    ) &&
    new Set(opts.map((o) => o.id)).size === opts.length &&
    new Set(opts.map((o) => o.name.trim().toLowerCase())).size === opts.length
  );
}
export function validOptionIds(ids: string[] | undefined, opts: AccommodationOption[]) {
  return (
    ids === undefined ||
    (Array.isArray(ids) &&
      new Set(ids).size === ids.length &&
      ids.every((id) => typeof id === 'string' && opts.some((o) => o.id === id)))
  );
}
