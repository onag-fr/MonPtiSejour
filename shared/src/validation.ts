import { type Booking, endOf, fmt, nights, people, startOf, validDate, validTime } from './domain';
import { type Payment, type BookingPricing, type TouristTaxRule } from './finance';
import {
  defaults,
  validRateBp,
  validTaxCollector,
  validTouristTaxRules,
  validSettings,
  type AccommodationOption,
  type PlatformConfig,
  type Settings,
} from './settings';
import { LIMITS } from './limits';
import { isRecord } from './migrations';
import {
  checklistErrors,
  pickChecklist,
  pickTemplate,
  type ReservationChecklist,
} from './checklist';
import { normalizeTask, pickTask, pickTaskSettings, type Task, taskErrors } from './tasks';

export type ValidatedData = {
  settings: Settings;
  bookings: Booking[];
  checklists: ReservationChecklist[];
  /** Tâches de l'hébergement (format 9), catégories supprimées ramenées à « Sans catégorie ». */
  tasks: Task[];
};
export type ValidationReport = {
  /** Données nettoyées (champs connus uniquement), présentes seulement sans erreur. */
  data?: ValidatedData;
  /** Invariants techniques non respectés : les données sont refusées. */
  errors: string[];
  /** Règles métier non respectées (paramètres actuels) : données acceptées, à signaler. */
  warnings: string[];
};

const MAX_LISTED = 20;
const BOOKING_TEXT = {
  name: LIMITS.name,
  reference: LIMITS.reference,
  welcome: LIMITS.welcome,
  notes: LIMITS.notes,
};
const BOOKING_FIELDS = ['platform', 'start', 'end', 'arrival', 'departure'] as const;

/** Limite une liste de messages pour l'affichage. */
export function summarize(messages: string[], max = MAX_LISTED) {
  return messages.length <= max
    ? messages
    : [...messages.slice(0, max), `… et ${messages.length - max} autre(s).`];
}

const validCount = (v: unknown) =>
  Number.isInteger(v) && (v as number) >= 0 && (v as number) <= LIMITS.count;
const label = (i: number, r: { name?: unknown; start?: unknown }) =>
  `Réservation n° ${i + 1}` +
  (typeof r.name === 'string' && r.name.trim()
    ? ` (${r.name.trim().slice(0, 40)}${typeof r.start === 'string' && validDate(r.start) ? ', ' + fmt(r.start, true) : ''})`
    : '');

function pickSettings(s: Settings): Settings {
  const out = Object.fromEntries(Object.keys(defaults).map((k) => [k, s[k as keyof Settings]]));
  return {
    ...(out as Settings),
    platforms: s.platforms.map(
      (p): PlatformConfig => ({
        id: p.id,
        name: p.name,
        color: p.color,
        active: p.active,
        ...('managementUrl' in p ? { managementUrl: p.managementUrl } : {}),
        commissionRateBp: p.commissionRateBp,
        commissionVatBp: p.commissionVatBp,
        taxCollector: p.taxCollector,
      }),
    ),
    touristTaxRules: pickRules(s.touristTaxRules),
    preparation: pickTemplate(s.preparation),
    tasks: pickTaskSettings(s.tasks),
    options: s.options.map(
      (o): AccommodationOption => ({ id: o.id, name: o.name, active: o.active }),
    ),
  };
}

/**
 * Réservation réduite à ses champs connus (champs inconnus supprimés, AUD-01), tarification,
 * règles de taxe et versements compris ; exporté pour le backend (V0.3.4.0).
 */
export function pickBooking(r: Record<string, unknown>): Booking {
  const b = Object.fromEntries(
    [
      'id',
      'name',
      'platform',
      'start',
      'end',
      'arrival',
      'departure',
      'adults',
      'children',
      'babies',
      'reference',
      'welcome',
      'notes',
    ].map((k) => [k, r[k]]),
  ) as unknown as Booking;
  if ('vehicleCount' in r) b.vehicleCount = r.vehicleCount as number | null | undefined;
  if ('optionIds' in r) b.optionIds = [...(r.optionIds as string[])];
  if (r.pricing !== undefined) b.pricing = pickPricing(r.pricing as BookingPricing);
  if (r.payments !== undefined)
    b.payments = (r.payments as Payment[]).map(({ id, date, amountCents, taxCents, label }) => ({
      id,
      date,
      amountCents,
      taxCents,
      label,
    }));
  return b;
}

const PRICING_KEYS = [
  'mode',
  'weekdayRateCents',
  'weekdayRateSource',
  'weekendRateCents',
  'weekendRateSource',
  'actualNightsCents',
  'discountKind',
  'discountValue',
  'cleaningCents',
  'cleaningSource',
  'extrasCents',
  'otherFeesCents',
  'commissionRateBp',
  'commissionRateSource',
  'commissionCents',
  'commissionSource',
  'commissionVatBp',
  'commissionVatSource',
  'commissionVatCents',
  'commissionVatAmountSource',
  'commissionTtcCents',
  'commissionTtcSource',
  'taxStatus',
  'taxCents',
  'taxCollector',
  'taxRules',
  'taxExemptCount',
] as const;
const pickRules = (rules: TouristTaxRule[]) =>
  rules.map(({ year, communalRateBp, surchargeBp, capCents }) => ({
    year,
    communalRateBp,
    surchargeBp,
    capCents,
  }));
const pickPricing = (p: BookingPricing) => {
  const out = Object.fromEntries(PRICING_KEYS.map((k) => [k, p[k]])) as unknown as BookingPricing;
  if (out.taxRules) out.taxRules = pickRules(out.taxRules);
  return out;
};

/** Personnes exonérées : entre 0 et le nombre d'occupants (C5) ; message ou chaîne vide. */
export function exemptError(r: Pick<Booking, 'adults' | 'children' | 'babies' | 'pricing'>) {
  const n = r.pricing?.taxExemptCount;
  return n != null && n > r.adults + r.children + r.babies
    ? 'nombre de personnes exonérées supérieur au nombre d’occupants'
    : '';
}
const amount = (v: unknown, nullable: boolean) =>
  (nullable && v === null) ||
  (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= LIMITS.amountCents);
const oneOf = (v: unknown, values: unknown[]) => values.includes(v);

/** Contrôle de la tarification d'une réservation (V0.2.9.0) ; liste des anomalies. */
export function pricingErrors(p: unknown): string[] {
  if (!isRecord(p)) return ['tarification invalide'];
  const e: string[] = [];
  if (!oneOf(p.mode, ['auto', 'actual'])) e.push('mode de tarification invalide');
  for (const k of [
    'weekdayRateCents',
    'weekendRateCents',
    'actualNightsCents',
    'cleaningCents',
    'commissionCents',
    'commissionVatCents',
    'commissionTtcCents',
    'taxCents',
  ])
    if (!amount(p[k], true)) e.push(`montant « ${k} » invalide`);
  for (const k of ['extrasCents', 'otherFeesCents'])
    if (!amount(p[k], false)) e.push(`montant « ${k} » invalide`);
  for (const k of [
    'weekdayRateSource',
    'weekendRateSource',
    'cleaningSource',
    'commissionRateSource',
    'commissionSource',
    'commissionVatSource',
    'commissionVatAmountSource',
    'commissionTtcSource',
  ])
    if (!oneOf(p[k], ['auto', 'manual'])) e.push(`origine « ${k} » invalide`);
  if (!oneOf(p.discountKind, ['none', 'percent', 'amount'])) e.push('type de remise invalide');
  else if (
    !Number.isInteger(p.discountValue) ||
    (p.discountValue as number) < 0 ||
    (p.discountValue as number) >
      (p.discountKind === 'percent' ? LIMITS.rateBp : LIMITS.amountCents)
  )
    e.push('remise invalide');
  if (!validRateBp(p.commissionRateBp)) e.push('taux de commission invalide');
  if (!validRateBp(p.commissionVatBp)) e.push('taux de TVA sur commission invalide');
  if (!oneOf(p.taxStatus, ['unknown', 'none', 'amount', 'auto'])) e.push('statut de taxe invalide');
  else if (p.taxStatus === 'amount' && p.taxCents === null) e.push('montant de taxe manquant');
  if (!validTaxCollector(p.taxCollector)) e.push('collecteur de taxe invalide');
  if (p.taxRules !== null && !validTouristTaxRules(p.taxRules)) e.push('règles de taxe invalides');
  if (
    p.taxExemptCount !== null &&
    !(
      Number.isInteger(p.taxExemptCount) &&
      (p.taxExemptCount as number) >= 0 &&
      (p.taxExemptCount as number) <= LIMITS.count
    )
  )
    e.push('nombre de personnes exonérées invalide');
  return e;
}

/** Contrôle des versements d'une réservation (V0.2.9.2, B2) ; liste des anomalies. */
export function paymentErrors(list: unknown): string[] {
  if (!Array.isArray(list)) return ['versements invalides'];
  if (list.length > LIMITS.payments) return [`trop de versements (${LIMITS.payments} maximum)`];
  const e: string[] = [];
  const ids = new Set<unknown>();
  list.forEach((x, i) => {
    const n = `versement n° ${i + 1}`;
    if (!isRecord(x)) return e.push(`${n} invalide`);
    if (typeof x.id !== 'string' || !/^[A-Za-z0-9_-]+$/.test(x.id) || x.id.length > LIMITS.id)
      e.push(`${n} : identifiant invalide`);
    else if (ids.has(x.id)) e.push(`${n} : identifiant en double`);
    ids.add(x.id);
    if (typeof x.date !== 'string' || !validDate(x.date)) e.push(`${n} : date invalide`);
    const a = x.amountCents,
      t = x.taxCents;
    const signed = (v: unknown) =>
      Number.isInteger(v) && Math.abs(v as number) <= LIMITS.amountCents;
    if (!signed(a) || a === 0) e.push(`${n} : montant invalide ou nul`);
    if (!signed(t)) e.push(`${n} : part de taxe invalide`);
    else if (
      signed(a) &&
      ((t as number) * (a as number) < 0 || Math.abs(t as number) > Math.abs(a as number))
    )
      e.push(`${n} : part de taxe incohérente avec le montant`);
    if (typeof x.label !== 'string' || x.label.length > LIMITS.paymentLabel)
      e.push(`${n} : libellé invalide`);
    else if ((a as number) < 0 && !x.label.trim()) e.push(`${n} : motif du remboursement manquant`);
  });
  return e;
}

/**
 * Invariants techniques d'une réservation (structure, formats, références connues, tarification et
 * versements) ; exporté pour le backend (V0.3.4.0), sans changement de règle.
 */
export function bookingErrors(r: Record<string, unknown>, s: Settings): string[] {
  const e: string[] = [];
  if (r.pricing !== undefined) e.push(...pricingErrors(r.pricing));
  if (r.payments !== undefined) e.push(...paymentErrors(r.payments));
  if (
    isRecord(r.pricing) &&
    Number.isInteger(r.pricing.taxExemptCount) &&
    [r.adults, r.children, r.babies].every(validCount) &&
    exemptError(r as unknown as Booking)
  )
    e.push(exemptError(r as unknown as Booking));
  if (typeof r.id !== 'string' || !/^[A-Za-z0-9_-]+$/.test(r.id) || r.id.length > LIMITS.id)
    e.push('identifiant invalide');
  for (const [k, max] of Object.entries(BOOKING_TEXT)) {
    if (typeof r[k] !== 'string') e.push(`champ « ${k} » manquant ou invalide`);
    else if ((r[k] as string).length > max)
      e.push(`champ « ${k} » trop long (${max} caractères maximum)`);
  }
  for (const k of BOOKING_FIELDS)
    if (typeof r[k] !== 'string') e.push(`champ « ${k} » manquant ou invalide`);
  if (typeof r.platform === 'string' && !s.platforms.some((p) => p.id === r.platform))
    e.push(`plateforme inconnue « ${r.platform.slice(0, 40)} »`);
  const datesOk = [r.start, r.end].every((d) => typeof d === 'string' && validDate(d));
  if (!datesOk) e.push('dates invalides');
  else if ((r.end as string) <= (r.start as string)) e.push('départ antérieur ou égal à l’arrivée');
  if (![r.arrival, r.departure].every((t) => typeof t === 'string' && validTime(t)))
    e.push('horaires invalides');
  for (const k of ['adults', 'children', 'babies'])
    if (!validCount(r[k])) e.push(`nombre « ${k} » invalide (entier de 0 à ${LIMITS.count})`);
  if (r.vehicleCount != null && !validCount(r.vehicleCount))
    e.push(`nombre de véhicules invalide (entier de 0 à ${LIMITS.count})`);
  if (r.optionIds !== undefined) {
    const ids = r.optionIds;
    if (
      !Array.isArray(ids) ||
      new Set(ids).size !== ids.length ||
      !ids.every((id) => typeof id === 'string' && s.options.some((o) => o.id === id))
    )
      e.push('options invalides ou inconnues');
  }
  return e;
}

function bookingWarnings(r: Booking, s: Settings): string[] {
  const w: string[] = [];
  if (!r.name.trim()) w.push('nom du voyageur vide');
  if (r.adults < 1) w.push('aucun adulte');
  if (r.adults > s.adults) w.push(`${r.adults} adultes (maximum actuel : ${s.adults})`);
  if (r.children > s.children) w.push(`${r.children} enfants (maximum actuel : ${s.children})`);
  if (people(r) > s.capacity) w.push(`${people(r)} voyageurs (capacité actuelle : ${s.capacity})`);
  if (r.babies > s.babies) w.push(`${r.babies} bébés (maximum actuel : ${s.babies})`);
  if (r.vehicleCount != null && r.vehicleCount > s.vehicles)
    w.push(`${r.vehicleCount} véhicules (maximum actuel : ${s.vehicles})`);
  if (nights(r) < s.minNights)
    w.push(`${nights(r)} nuit(s) (durée minimale actuelle : ${s.minNights})`);
  return w;
}

/** Au-delà, la recherche s'arrête : évite un temps quadratique sur un fichier pathologique. */
export const MAX_OVERLAP_WARNINGS = 100;

function overlapWarnings(bookings: Booking[]): string[] {
  const sorted = bookings
    .map((r, i) => ({ r, i }))
    .sort((a, b) => startOf(a.r).localeCompare(startOf(b.r)));
  const w: string[] = [];
  for (let a = 0; a < sorted.length; a++)
    for (let b = a + 1; b < sorted.length && startOf(sorted[b].r) < endOf(sorted[a].r); b++) {
      if (w.length === MAX_OVERLAP_WARNINGS) return [...w, 'Autres chevauchements non détaillés.'];
      const [x, y] = [sorted[a], sorted[b]].sort((p, q) => p.i - q.i);
      w.push(
        `${label(x.i, x.r)} : chevauchement avec la réservation n° ${y.i + 1} (${y.r.name.trim() || 'sans nom'})`,
      );
    }
  return w;
}

/**
 * Valide des données au format courant (après migration) sans jamais lever d'exception.
 * Les invariants techniques produisent des erreurs ; les règles métier, qui dépendent des
 * paramètres actuels et peuvent différer de celles en vigueur lors de la création des
 * réservations, produisent des avertissements.
 */
export function validateData(input: unknown): ValidationReport {
  if (!isRecord(input)) return { errors: ['Format de données non reconnu.'], warnings: [] };
  const s = input.settings as Settings;
  if (!isRecord(s) || !validSettings(s))
    return { errors: ['Paramètres absents, incomplets ou invalides.'], warnings: [] };
  if (!Array.isArray(input.bookings))
    return { errors: ['Liste des réservations absente.'], warnings: [] };
  const raw: unknown[] = input.bookings;
  if (raw.length > LIMITS.bookings)
    return {
      errors: [`Trop de réservations : ${raw.length} (${LIMITS.bookings} maximum).`],
      warnings: [],
    };
  const errors: string[] = [];
  const seen = new Set<unknown>();
  raw.forEach((r, i) => {
    if (!isRecord(r)) return errors.push(`Réservation n° ${i + 1} : élément invalide.`);
    const e = bookingErrors(r, s);
    if (seen.has(r.id)) e.push('identifiant en double');
    seen.add(r.id);
    if (e.length) errors.push(`${label(i, r)} : ${e.join(', ')}.`);
  });
  if (errors.length) return { errors, warnings: [] };
  const bookings = (raw as Record<string, unknown>[]).map(pickBooking);
  const checklists = input.checklists === undefined ? [] : input.checklists;
  if (!Array.isArray(checklists))
    return { errors: ['Liste des checklists de préparation invalide.'], warnings: [] };
  const ids = new Set(bookings.map((b) => b.id));
  const owners = new Set<unknown>();
  checklists.forEach((c, i) => {
    const e = checklistErrors(c);
    const owner = isRecord(c) ? c.reservationId : undefined;
    if (!e.length && !ids.has(owner as string)) e.push('réservation absente');
    if (!e.length && owners.has(owner)) e.push('deux checklists pour la même réservation');
    owners.add(owner);
    if (e.length) errors.push(`Checklist de préparation n° ${i + 1} : ${e.join(', ')}.`);
  });
  if (errors.length) return { errors, warnings: [] };
  const rawTasks = input.tasks === undefined ? [] : input.tasks;
  if (!Array.isArray(rawTasks)) return { errors: ['Liste des tâches invalide.'], warnings: [] };
  if (rawTasks.length > LIMITS.tasks)
    return {
      errors: [`Trop de tâches : ${rawTasks.length} (${LIMITS.tasks} maximum).`],
      warnings: [],
    };
  const taskIds = new Set<unknown>();
  rawTasks.forEach((x, i) => {
    const e = taskErrors(x);
    const id = isRecord(x) ? x.id : undefined;
    if (!e.length && taskIds.has(id)) e.push('identifiant en double');
    taskIds.add(id);
    if (e.length) errors.push(`Tâche n° ${i + 1} : ${e.join(', ')}.`);
  });
  if (errors.length) return { errors, warnings: [] };
  const tasks = (rawTasks as Task[]).map((x) => normalizeTask(pickTask(x), s.tasks));
  const orphans = tasks.filter(
    (x, i) => x.categoryId !== (rawTasks as Task[])[i].categoryId,
  ).length;
  const warnings = [
    ...bookings.flatMap((r, i) => {
      const w = bookingWarnings(r, s);
      return w.length ? [`${label(i, r)} : ${w.join(', ')}.`] : [];
    }),
    ...overlapWarnings(bookings),
    ...(orphans
      ? [
          `${orphans} ${orphans > 1 ? 'tâches rattachées à une catégorie absente seront classées' : 'tâche rattachée à une catégorie absente sera classée'} « Sans catégorie ».`,
        ]
      : []),
  ];
  return {
    data: {
      settings: pickSettings(s),
      bookings,
      checklists: (checklists as ReservationChecklist[]).map(pickChecklist),
      tasks,
    },
    errors,
    warnings,
  };
}
