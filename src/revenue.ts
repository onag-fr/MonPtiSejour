/**
 * Revenus et encaissements de l'hébergement (V0.2.9.4, REVENUE_SPECIFICATION.md section 6,
 * décisions A11, R1 à R10). Fonctions pures, indépendantes de React et du stockage, partagées par
 * les graphiques, les totaux et les exports (aucun calcul dupliqué).
 *
 * - Activité : revenu net des nuits, chaque nuit dans son mois (répartition au centime près) ;
 *   réservations à tarification incomplète exclues et comptées à part.
 * - Encaissements : versements à leur date réelle, hors taxe de séjour, remboursements déduits ;
 *   comptés même si la tarification est incomplète (argent réellement reçu).
 * - Réalisé : nuits dont la date est passée ; futur : nuits à venir (prévisions, pas des versements).
 * - La taxe de séjour n'est jamais un revenu.
 */
import type { Booking } from './domain';
import { computeStay, nightShares, paymentSummary, type NightShare } from './finance';

export type RevenueMode = 'activity' | 'collections';
export type Amounts = {
  grossCents: number;
  /** Commissions TTC retenues. */
  commissionCents: number;
  otherFeesCents: number;
  netCents: number;
};
const zero = (): Amounts => ({ grossCents: 0, commissionCents: 0, otherFeesCents: 0, netCents: 0 });
const add = (a: Amounts, n: Amounts) => {
  a.grossCents += n.grossCents;
  a.commissionCents += n.commissionCents;
  a.otherFeesCents += n.otherFeesCents;
  a.netCents += n.netCents;
};

/** Nuits d'une réservation à tarification complète ; null sinon. Mémorisé par réservation. */
const cache = new WeakMap<Booking, NightShare[] | null>();
export function activityNights(b: Booking): NightShare[] | null {
  if (cache.has(b)) return cache.get(b) ?? null;
  const shares =
    b.pricing && !computeStay(b, b.pricing).missing.length ? nightShares(b, b.pricing) : null;
  cache.set(b, shares);
  return shares;
}

const byPlatform = (bookings: Booking[], platform: string | null) =>
  platform === null ? bookings : bookings.filter((b) => b.platform === platform);
/** Montant encaissé hors taxe d'un versement. */
const received = (x: { amountCents: number; taxCents: number }) => x.amountCents - x.taxCents;

/** Années proposées : activité, encaissements et année en cours, par ordre croissant. */
export function revenueYears(bookings: Booking[], currentYear: number): number[] {
  const years = new Set([currentYear]);
  for (const b of bookings) {
    for (const n of activityNights(b) ?? []) years.add(Number(n.date.slice(0, 4)));
    for (const x of b.payments ?? []) years.add(Number(x.date.slice(0, 4)));
  }
  return [...years].sort((a, b) => a - b);
}

/** Activité des douze mois d'une année (indice 0 : janvier). */
export function monthlyActivity(bookings: Booking[], year: number, platform: string | null) {
  const months = Array.from({ length: 12 }, zero);
  const prefix = String(year) + '-';
  for (const b of byPlatform(bookings, platform))
    for (const n of activityNights(b) ?? [])
      if (n.date.startsWith(prefix)) add(months[Number(n.date.slice(5, 7)) - 1], n);
  return months;
}

/** Encaissements hors taxe des douze mois d'une année, à la date des versements. */
export function monthlyCollections(bookings: Booking[], year: number, platform: string | null) {
  const months = Array.from({ length: 12 }, () => 0);
  const prefix = String(year) + '-';
  for (const b of byPlatform(bookings, platform))
    for (const x of b.payments ?? [])
      if (x.date.startsWith(prefix)) months[Number(x.date.slice(5, 7)) - 1] += received(x);
  return months;
}

/** Valeurs mensuelles du mode choisi : revenu net d'activité ou encaissements. */
export function monthlyValues(
  bookings: Booking[],
  year: number,
  platform: string | null,
  mode: RevenueMode,
): number[] {
  return mode === 'activity'
    ? monthlyActivity(bookings, year, platform).map((m) => m.netCents)
    : monthlyCollections(bookings, year, platform);
}

/** Somme exacte, puis moyenne mensuelle = total annuel / 12, arrondie au centime (R7). */
export const total = (values: number[]) => values.reduce((a, v) => a + v, 0);
export const monthlyAverage = (yearTotal: number) =>
  Math.sign(yearTotal) * Math.floor((Math.abs(yearTotal) * 2 + 12) / 24);

/** Répartition par plateforme (R4) : montants non nuls, du plus grand au plus petit. */
export function platformBreakdown(bookings: Booking[], year: number, mode: RevenueMode) {
  const totals = new Map<string, number>();
  for (const b of bookings) {
    const v = total(monthlyValues([b], year, null, mode));
    if (v || totals.has(b.platform)) totals.set(b.platform, (totals.get(b.platform) ?? 0) + v);
  }
  return [...totals]
    .map(([platform, cents]) => ({ platform, cents }))
    .filter((x) => x.cents !== 0)
    .sort((a, b) => b.cents - a.cents || a.platform.localeCompare(b.platform));
}

/** Réservations ayant des nuits dans l'année mais une tarification absente ou incomplète (R5). */
export function incompleteCount(bookings: Booking[], year: number, platform: string | null) {
  return byPlatform(bookings, platform).filter(
    (b) => !activityNights(b) && b.start < `${year + 1}-01-01` && b.end > `${year}-01-01`,
  ).length;
}

export type AllTimeSummary = {
  realized: Amounts;
  future: Amounts;
  /** Encaissé hors taxe, toutes années. */
  receivedCents: number;
  /** Restant à encaisser des réservations dont le revenu attendu est connu (R6). */
  remainingCents: number;
  /** Trop-perçus, affichés à part. */
  overpaidCents: number;
};

/** Total des revenus toutes années (R6) : filtre de plateforme appliqué, filtre d'année ignoré. */
export function allTimeSummary(
  bookings: Booking[],
  today: string,
  platform: string | null,
): AllTimeSummary {
  const out: AllTimeSummary = {
    realized: zero(),
    future: zero(),
    receivedCents: 0,
    remainingCents: 0,
    overpaidCents: 0,
  };
  for (const b of byPlatform(bookings, platform)) {
    for (const n of activityNights(b) ?? []) add(n.date < today ? out.realized : out.future, n);
    const p = paymentSummary(b, b.pricing, b.payments);
    out.receivedCents += p.receivedCents;
    if (p.remainingCents !== null) {
      if (p.remainingCents > 0) out.remainingCents += p.remainingCents;
      else out.overpaidCents -= p.remainingCents;
    }
  }
  return out;
}

/** Évolution annuelle (V5) : réalisé et prévision (activité) ou encaissements par année. */
export function annualEvolution(
  bookings: Booking[],
  today: string,
  platform: string | null,
  mode: RevenueMode,
) {
  const years = new Map<number, { realizedCents: number; futureCents: number }>();
  const at = (y: number) => {
    const v = years.get(y) ?? { realizedCents: 0, futureCents: 0 };
    years.set(y, v);
    return v;
  };
  for (const b of byPlatform(bookings, platform)) {
    if (mode === 'activity')
      for (const n of activityNights(b) ?? []) {
        const v = at(Number(n.date.slice(0, 4)));
        if (n.date < today) v.realizedCents += n.netCents;
        else v.futureCents += n.netCents;
      }
    else
      for (const x of b.payments ?? []) at(Number(x.date.slice(0, 4))).realizedCents += received(x);
  }
  return [...years].map(([year, v]) => ({ year, ...v })).sort((a, b) => a.year - b.year);
}
