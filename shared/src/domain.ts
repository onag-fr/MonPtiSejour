import { minutesBetween } from './clock';
import type { BookingPricing, Payment } from './finance';
import { defaults, validOptionIds, type Settings } from './settings';
export type Platform = string;
export interface Booking {
  id: string;
  name: string;
  platform: Platform | '';
  start: string;
  end: string;
  arrival: string;
  departure: string;
  adults: number;
  children: number;
  babies: number;
  reference: string;
  welcome: string;
  notes: string;
  vehicleCount?: number | null;
  optionIds?: string[];
  /** Tarification (V0.2.9.0) ; absente : statut financier « Non renseigné ». */
  pricing?: BookingPricing;
  /** Versements reçus (V0.2.9.2) ; absents : aucun versement. */
  payments?: Payment[];
}
export const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fmt = (d: string, year = false) =>
  new Date(d + 'T12:00').toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    ...(year ? { year: 'numeric' } : {}),
  });
export const nextDay = (d: string) => {
  const x = new Date(d + 'T12:00');
  x.setDate(x.getDate() + 1);
  return iso(x);
};
export const minimumDeparture = (d: string, s: Settings) =>
  Array.from({ length: s.minNights }).reduce<string>((x) => nextDay(x), d);
export const departureAfterArrivalChange = (start: string, end: string, s: Settings) =>
  end >= minimumDeparture(start, s) ? end : minimumDeparture(start, s);
export const nights = (r: Booking) =>
  Math.round((Date.parse(r.end) - Date.parse(r.start)) / 86400000);
export const people = (r: Booking) => r.adults + r.children;
export const formatGuestSummary = (r: Booking) =>
  `${people(r)} voyageur${people(r) === 1 ? '' : 's'} (${[
    [r.adults, 'adulte'],
    [r.children, 'enfant'],
    [r.babies, 'bébé'],
  ]
    .filter(([n]) => Number(n) > 0)
    .map(([n, label]) => `${n} ${label}${n === 1 ? '' : 's'}`)
    .join(', ')})`;
export const guests = formatGuestSummary;
export const vehicleLabel = (r: Booking) =>
  r.vehicleCount == null
    ? 'À définir'
    : `${r.vehicleCount} véhicule${r.vehicleCount === 1 ? '' : 's'}`;
export const startOf = (r: Booking) => r.start + 'T' + r.arrival;
export const endOf = (r: Booking) => r.end + 'T' + r.departure;
export const status = (r: Booking, now: string) =>
  now < startOf(r) ? 'future' : now < endOf(r) ? 'current' : 'past';
export const labels = { future: 'À venir', current: 'En cours', past: 'Terminée' };
export const blank = (d: string, s: Settings): Booking => ({
  id: '',
  name: '',
  platform: '',
  start: d,
  end: minimumDeparture(d, s),
  arrival: s.arrival,
  departure: s.departure,
  adults: Math.min(2, s.adults),
  children: 0,
  babies: 0,
  reference: '',
  welcome: 'À définir',
  notes: '',
  vehicleCount: null,
  optionIds: [],
});
/** Version enregistrée de la réservation modifiée, absente pour une création. */
const stored = (r: Booking, all: Booking[]) => (r.id ? all.find((s) => s.id === r.id) : undefined);
const sameFields = (a: Booking | undefined, b: Booking, keys: (keyof Booking)[]) =>
  !!a && keys.every((k) => a[k] === b[k]);
/**
 * Contrôles du formulaire. Les règles métier configurables (durée minimale, chevauchements,
 * capacité) ne s'appliquent qu'aux éléments modifiés : une réservation existante reste
 * modifiable (notes, référence…) même si les paramètres ont changé depuis sa création (AUD-14).
 * Le format des dates, horaires et nombres est toujours contrôlé.
 */
export function checks(r: Booking, all: Booking[], s: Settings) {
  const settings = s; // paramètres explicites (AUD-09)
  const previous = stored(r, all);
  const datesKept = sameFields(previous, r, ['start', 'end', 'arrival', 'departure']);
  const guestsKept = sameFields(previous, r, ['adults', 'children', 'babies']);
  const conflicts = all
    .filter((s) => s.id !== r.id && startOf(r) < endOf(s) && startOf(s) < endOf(r))
    .sort((a, b) => startOf(a).localeCompare(startOf(b)));
  return {
    dateError:
      !validDate(r.start) || !validDate(r.end) || !validTime(r.arrival) || !validTime(r.departure)
        ? 'Renseigner des dates et horaires valides.'
        : datesKept
          ? ''
          : nights(r) < settings.minNights
            ? settings.minNights === 2
              ? 'Le séjour doit durer au moins deux nuits.'
              : `Le séjour doit durer au moins ${settings.minNights} nuit(s).`
            : conflicts.length
              ? conflicts
                  .map(
                    (s) =>
                      `Chevauchement avec la réservation de ${s.name}.\nArrivée : ${fmt(s.start, true)} à ${s.arrival}\nDépart : ${fmt(s.end, true)} à ${s.departure}`,
                  )
                  .join('\n\n')
              : '',
    guestError:
      ![r.adults, r.children, r.babies].every((n) => Number.isInteger(n) && n >= 0) ||
      (!guestsKept &&
        (r.adults < 1 ||
          r.adults > settings.adults ||
          r.children > settings.children ||
          people(r) > settings.capacity ||
          r.babies > settings.babies))
        ? `Capacité maximale : ${settings.capacity} adultes et enfants, dont ${settings.adults} adultes maximum, ${settings.children} enfants maximum, ${settings.babies} bébé(s).`
        : '',
  };
}
export const seed: Booking[] = [
  ['Martin', 'Airbnb', '04', '06', '16:00', '12:00', 3, 2],
  ['Dupont', 'Booking', '06', '09', '16:00', '11:00', 4, 0],
  ['Bernard', 'Direct', '11', '13', '17:00', '11:00', 2, 2],
  ['Robert', 'Airbnb', '18', '20', '16:00', '11:00', 2, 0],
  ['Thomas', 'Booking', '23', '27', '16:00', '11:00', 5, 2],
].map((a, i) => ({
  ...blank('2026-12-' + a[2], defaults),
  id: String(i + 1),
  name: String(a[0]),
  platform: a[1] as Platform,
  end: '2026-12-' + a[3],
  arrival: String(a[4]),
  departure: String(a[5]),
  adults: Number(a[6]),
  children: Number(a[7]),
}));
/** Motif de refus d'enregistrement d'une réservation (V0.3.4.0, explication côté serveur). */
export type SaveIssue = 'options' | 'vehicles' | 'dates' | 'guests' | 'name' | 'platform';
/**
 * Motifs pour lesquels une réservation ne peut pas être enregistrée, selon les paramètres et les
 * réservations existantes (AUD-14 compris) ; aucun motif : enregistrement possible (`canSave`).
 */
export function saveIssues(r: Booking, all: Booking[], s: Settings): SaveIssue[] {
  const settings = s; // paramètres explicites (AUD-09)
  const c = checks(r, all, settings);
  const issues: SaveIssue[] = [];
  if (
    !validOptionIds(r.optionIds, settings.options) ||
    !(r.optionIds ?? []).every((id) =>
      settings.options.some(
        (o) =>
          o.id === id && (o.active || all.some((b) => b.id === r.id && b.optionIds?.includes(id))),
      ),
    )
  )
    issues.push('options');
  if (
    !(
      r.vehicleCount == null ||
      (Number.isInteger(r.vehicleCount) &&
        r.vehicleCount >= 0 &&
        (r.vehicleCount <= settings.vehicles || r.vehicleCount === stored(r, all)?.vehicleCount))
    )
  )
    issues.push('vehicles');
  if (c.dateError) issues.push('dates');
  if (c.guestError) issues.push('guests');
  if (!r.name.trim()) issues.push('name');
  if (
    !settings.platforms.some(
      (p) =>
        p.id === r.platform && (p.active || all.some((x) => x.id === r.id && x.platform === p.id)),
    )
  )
    issues.push('platform');
  return issues;
}
export const canSave = (r: Booking, all: Booking[], s: Settings) =>
  saveIssues(r, all, s).length === 0;
export const relativeDate = (d: string, today: string) => {
  const delta = (Date.parse(d) - Date.parse(today)) / 86400000;
  return delta === 0
    ? 'Aujourd’hui'
    : delta === 1
      ? 'Demain'
      : delta > 1
        ? `Dans ${delta} jours`
        : fmt(d);
};
export const validDate = (d: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().slice(0, 10) === d;
export const validTime = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
export function monthMetrics(all: Booking[], y: number, m: number, s: Settings) {
  const settings = s; // paramètres explicites (AUD-09)
  const days = new Date(y, m + 1, 0).getDate(),
    first = iso(new Date(y, m, 1)),
    last = iso(new Date(y, m + 1, 1));
  const monthly = all.filter((r) => r.start < last && r.end > first);
  const dates = Array.from({ length: days }, (_, i) => iso(new Date(y, m, i + 1)));
  const counts = settings.platforms.map(({ id: p }) => ({
    p,
    n: dates.filter((d) => monthly.some((r) => r.platform === p && r.start <= d && d < r.end))
      .length,
  }));
  const used = dates.filter((d) => monthly.some((r) => r.start <= d && d < r.end)).length;
  return {
    monthly,
    counts,
    used,
    free: days - used,
    reservationCounts: settings.platforms.map(({ id: p }) => ({
      p,
      n: monthly.filter((r) => r.platform === p).length,
    })),
  };
}
/** Temps entre deux séjours, en minutes réelles dans le fuseau de l'hébergement (AUD-04). */
export const rotationMinutes = (r: Booking, s: Booking) => minutesBetween(endOf(r), startOf(s));
export type StayEvent = {
  r: Booking;
  kind: 'arrival' | 'departure';
  at: string;
};
export function upcomingEvents(all: Booking[], now: string): StayEvent[] {
  return all
    .flatMap((r): StayEvent[] => [
      { r, kind: 'arrival', at: startOf(r) },
      { r, kind: 'departure', at: endOf(r) },
    ])
    .filter((e) => e.at > now)
    .sort(
      (a, b) =>
        a.at.localeCompare(b.at) ||
        (a.kind === b.kind
          ? a.r.id.localeCompare(b.r.id, undefined, { numeric: true })
          : a.kind === 'departure'
            ? -1
            : 1),
    );
}
// Each week is divided into fourteen symbolic half-days.
export function calendarSegment(r: Booking, week: string) {
  const delta = (d: string) => (Date.parse(d) - Date.parse(week)) / 86400000;
  const a = delta(r.start) * 2 + 1,
    b = delta(r.end) * 2 + 1;
  const left = Math.max(0, a),
    right = Math.min(14, b);
  return right > left
    ? { left, right, arrival: a >= 0 && a < 14, departure: b > 0 && b <= 14 }
    : null;
}
export const nightLabel = (n: number) => `${n} nuit${n === 1 ? '' : 's'}`;
export function staySituation(all: Booking[], now: string) {
  const sorted = [...all].sort((a, b) => startOf(a).localeCompare(startOf(b)));
  const current = sorted.find((r) => status(r, now) === 'current');
  const next = sorted.find((r) => startOf(r) > now);
  // Rotation en cours : premier couple (départ r, arrivée s le même jour) encadrant l'instant,
  // dans l'ordre des séjours. Index des arrivées par date : temps quasi linéaire au lieu de
  // comparer toutes les paires (AUD-24) ; résultat identique (test d'équivalence).
  const arrivals = new Map<string, Booking[]>();
  for (const s of sorted) arrivals.set(s.start, [...(arrivals.get(s.start) ?? []), s]);
  let turn: { r: Booking; s: Booking } | undefined;
  for (const r of sorted) {
    if (endOf(r) > now) continue;
    const s = arrivals
      .get(r.end)
      ?.find((x) => r.id !== x.id && endOf(r) <= startOf(x) && now < startOf(x));
    if (s) {
      turn = { r, s };
      break;
    }
  }
  return {
    current,
    next,
    turn,
    remainingMinutes: turn ? minutesBetween(now, startOf(turn.s)) : null,
  };
}
// Half-day occupancy follows the main calendar convention, independently of exact times.
export function dateOccupancy(d: string, r: Booking, all: Booking[]) {
  const others = all.filter((s) => s.id !== r.id);
  return {
    am: others.some((s) => s.start < d && d <= s.end),
    pm: others.some((s) => s.start <= d && d < s.end),
  };
}
export function selectableDate(
  d: string,
  kind: 'arrival' | 'departure',
  r: Booking,
  all: Booking[],
  s: Settings,
) {
  const occupied = dateOccupancy(d, r, all);
  if ((kind === 'arrival' && occupied.pm) || (kind === 'departure' && occupied.am)) return false;
  const candidate =
    kind === 'arrival' ? { ...r, start: d, end: minimumDeparture(d, s) } : { ...r, end: d };
  return !checks(candidate, all, s).dateError;
}
export function changeArrivalDate(d: string, r: Booking, all: Booking[], s: Settings): Booking {
  const candidate = { ...r, start: d, end: departureAfterArrivalChange(d, r.end, s) };
  return checks(candidate, all, s).dateError
    ? { ...candidate, end: minimumDeparture(d, s) }
    : candidate;
}
export function formatPreparationDuration(minutes: number): string {
  const h = Math.floor(minutes / 60),
    m = minutes % 60;
  if (!h) return `${m} ${m === 1 ? 'minute' : 'minutes'}`;
  if (m) return `${h} h ${m} min`;
  return `${h} ${h === 1 ? 'heure' : 'heures'}`;
}
