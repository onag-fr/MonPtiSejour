import { LIMITS } from './limits';
import type { TaxCollector, TouristTaxRule } from './finance';
import { EMPTY_TEMPLATE, validTemplate, type ChecklistTemplate } from './checklist';
import { EMPTY_TASK_SETTINGS, validTaskSettings, type TaskSettings } from './tasks';
export type PlatformConfig = {
  id: string;
  name: string;
  color: string;
  active: boolean;
  managementUrl?: string;
  /** Taux de commission en points de base (1 550 = 15,50 %) ; null : non renseigné (V0.2.9.0). */
  commissionRateBp: number | null;
  /** Taux de TVA sur la commission en points de base (2 000 = 20 %) ; null : non renseigné (A14). */
  commissionVatBp: number | null;
  /** Collecteur par défaut de la taxe de séjour ; null : non renseigné. */
  taxCollector: TaxCollector | null;
};
/** Tarifs par défaut en centimes ; null : non renseigné, distinct de 0 (V0.2.9.0). */
export type PricingDefaults = {
  weekdayNightCents: number | null;
  weekendNightCents: number | null;
  cleaningCents: number | null;
};
export type AccommodationOption = {
  id: string;
  name: string;
  active: boolean;
};
/** Taux et collecteurs initiaux des plateformes d'origine, à vérifier (A13, A14). */
export const INITIAL_PLATFORM_PRICING: Record<
  string,
  Pick<PlatformConfig, 'commissionRateBp' | 'commissionVatBp' | 'taxCollector'>
> = {
  Airbnb: { commissionRateBp: 1550, commissionVatBp: 2000, taxCollector: null },
  Booking: { commissionRateBp: 1500, commissionVatBp: 2000, taxCollector: null },
  Direct: { commissionRateBp: 0, commissionVatBp: 0, taxCollector: 'host' },
};
const validCents = (v: unknown) =>
  v === null || (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= LIMITS.amountCents);
export function validPricingDefaults(p: PricingDefaults) {
  return (
    !!p &&
    typeof p === 'object' &&
    [p.weekdayNightCents, p.weekendNightCents, p.cleaningCents].every(validCents)
  );
}
export const validRateBp = (v: unknown) =>
  v === null || (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= LIMITS.rateBp);
export const validTaxCollector = (v: unknown) => v === null || v === 'platform' || v === 'host';
/** Règles initiales de taxe de séjour (meublé non classé, Bouconville-Vauclair), à vérifier (C6). */
export const INITIAL_TOURIST_TAX_RULES: TouristTaxRule[] = [
  { year: 2026, communalRateBp: 500, surchargeBp: 1000, capCents: 460 },
];
/** Règles annuelles valides : années distinctes (2000 à 2100), taux et plafond bornés. */
export function validTouristTaxRules(v: unknown): v is TouristTaxRule[] {
  return (
    Array.isArray(v) &&
    v.length <= LIMITS.taxRules &&
    v.every(
      (r) =>
        !!r &&
        typeof r === 'object' &&
        Number.isInteger(r.year) &&
        r.year >= 2000 &&
        r.year <= 2100 &&
        validRateBp(r.communalRateBp) &&
        validRateBp(r.surchargeBp) &&
        validCents(r.capCents),
    ) &&
    new Set(v.map((r) => r.year)).size === v.length
  );
}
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
  // Valeurs initiales indicatives, à vérifier (décision A13).
  pricing: {
    weekdayNightCents: 12900,
    weekendNightCents: 14900,
    cleaningCents: 7000,
  } as PricingDefaults,
  // Taxe de séjour par année d'application (C4, C6) ; valeurs locales à vérifier chaque année.
  touristTaxRules: structuredClone(INITIAL_TOURIST_TAX_RULES),
  // Suivi des versements et encaissements (E1, V0.2.9.6) : désactivé par défaut, réactivable ;
  // les versements saisis sont conservés et seulement masqués.
  trackPayments: false,
  // Préparation de l'hébergement (V0.9.2.0, P8) : désactivée, checklist par défaut vide ; aucune
  // donnée métier préremplie.
  preparation: structuredClone(EMPTY_TEMPLATE) as ChecklistTemplate,
  // Gestion des tâches (V0.9.3.0, T6) : désactivée, sans catégorie ; aucune donnée préremplie.
  tasks: structuredClone(EMPTY_TASK_SETTINGS) as TaskSettings,
  platforms: [
    {
      id: 'Airbnb',
      name: 'Airbnb',
      color: '#ff5a5f',
      active: true,
      ...INITIAL_PLATFORM_PRICING.Airbnb,
    },
    {
      id: 'Booking',
      name: 'Booking',
      color: '#003580',
      active: true,
      ...INITIAL_PLATFORM_PRICING.Booking,
    },
    {
      id: 'Direct',
      name: 'Direct',
      color: '#52715f',
      active: true,
      ...INITIAL_PLATFORM_PRICING.Direct,
    },
  ] as PlatformConfig[],
};
export type Settings = typeof defaults;
export const platformName = (id: string, s: Settings) =>
  s.platforms.find((p) => p.id === id)?.name ?? id;
export const platformColor = (id: string, s: Settings) =>
  s.platforms.find((p) => p.id === id)?.color ?? '#64748b';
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
    validPricingDefaults(s.pricing) &&
    validTouristTaxRules(s.touristTaxRules) &&
    typeof s.trackPayments === 'boolean' &&
    validTemplate(s.preparation) &&
    validTaskSettings(s.tasks) &&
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
        validRateBp(p.commissionRateBp) &&
        validRateBp(p.commissionVatBp) &&
        validTaxCollector(p.taxCollector) &&
        /^#[0-9a-f]{6}$/i.test(p.color),
    ) &&
    new Set(s.platforms.map((p) => p.id)).size === s.platforms.length &&
    new Set(s.platforms.map((p) => p.name.trim().toLowerCase())).size === s.platforms.length
  );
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
