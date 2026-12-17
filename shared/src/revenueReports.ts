/**
 * Réponses des revenus (V0.4.4.0, décision D3) : synthèse, mois, détail et comparaison des
 * plateformes, construites à partir des fonctions de `revenue.ts`. Utilisées telles quelles par
 * l'API (`/revenues/*`, V0.3.5.0) et par l'interface en mode local : mêmes chiffres par
 * construction. Suivi des versements désactivé (E1) : champs d'encaissement absents.
 */
import type { Booking } from './domain';
import {
  type AllTimeSummary,
  allTimeSummary,
  type Amounts,
  annualEvolution,
  incompleteCount,
  monthlyActivity,
  monthlyAverage,
  monthlyCollections,
  platformBreakdown,
  platformComparison,
  type PlatformRow,
  type RevenueMode,
  revenueYears,
  total,
  type YearIndicators,
  yearIndicators,
} from './revenue';

export type RevenueInput = {
  bookings: Booking[];
  /** Suivi des versements (E1). */
  trackPayments: boolean;
  /** Date du jour de l'hébergement (AAAA-MM-JJ). */
  today: string;
  year: number;
  /** Filtre de plateforme ; null : toutes. */
  platform: string | null;
  mode: RevenueMode;
  /** Plateformes configurées, dans leur ordre ; active : proposée même sans réservation (H4). */
  platforms: { id: string; active: boolean }[];
};

type Filters = { platformId: string | null; mode: RevenueMode; trackPayments: boolean };
type Indicators = Omit<YearIndicators, 'receivedCents'> & { receivedCents?: number };

export type RevenueSummaryReport = Filters & {
  year: number;
  years: number[];
  totals: { netCents: number; grossCents: number; commissionCents: number; receivedCents?: number };
  indicators: { current: Indicators; previous: Indicators };
  breakdown: { platform: string; cents: number }[];
  incomplete: number;
  allTime?: { receivedCents: number; remainingCents: number; overpaidCents: number };
};
export type RevenueMonthlyReport = Filters & {
  year: number;
  activity: Amounts[];
  collections?: number[];
  values: number[];
  totalCents: number;
  monthlyAverageCents: number;
};
export type RevenueDetailsReport = Filters & {
  allTime: Pick<AllTimeSummary, 'realized' | 'future'> &
    Partial<Pick<AllTimeSummary, 'receivedCents' | 'remainingCents' | 'overpaidCents'>>;
  evolution: { year: number; realizedCents: number; futureCents: number }[];
};
export type RevenuePlatformsReport = {
  year: number;
  rows: PlatformRow[];
  total: PlatformRow;
  /** Réservations de l'année sans tarification complète, toutes plateformes (V0.4.4.0, D4). */
  incomplete: number;
};

const filters = (i: RevenueInput): Filters => ({
  platformId: i.platform,
  mode: i.mode,
  trackPayments: i.trackPayments,
});

/** Indicateurs sans les encaissements si le suivi des versements est désactivé (E1). */
const indicators = (v: YearIndicators, track: boolean): Indicators => {
  if (track) return v;
  const { receivedCents: _r, ...rest } = v;
  return rest;
};

/** Synthèse : cartes, indicateurs (année et année précédente), répartition, années. */
export function revenueSummary(i: RevenueInput): RevenueSummaryReport {
  const activity = monthlyActivity(i.bookings, i.year, i.platform);
  const allTime = allTimeSummary(i.bookings, i.today, i.platform);
  return {
    year: i.year,
    ...filters(i),
    years: revenueYears(i.bookings, Number(i.today.slice(0, 4))),
    totals: {
      netCents: total(activity.map((m) => m.netCents)),
      grossCents: total(activity.map((m) => m.grossCents)),
      commissionCents: total(activity.map((m) => m.commissionCents)),
      ...(i.trackPayments
        ? { receivedCents: total(monthlyCollections(i.bookings, i.year, i.platform)) }
        : {}),
    },
    indicators: {
      current: indicators(yearIndicators(i.bookings, i.year, i.platform, i.today), i.trackPayments),
      previous: indicators(
        yearIndicators(i.bookings, i.year - 1, i.platform, i.today),
        i.trackPayments,
      ),
    },
    breakdown: platformBreakdown(i.bookings, i.year, i.mode),
    incomplete: incompleteCount(i.bookings, i.year, i.platform),
    ...(i.trackPayments
      ? {
          allTime: {
            receivedCents: allTime.receivedCents,
            remainingCents: allTime.remainingCents,
            overpaidCents: allTime.overpaidCents,
          },
        }
      : {}),
  };
}

/** Douze mois : activité, encaissements (si suivis), valeurs du mode, total et moyenne (R7). */
export function revenueMonthly(i: RevenueInput): RevenueMonthlyReport {
  const activity = monthlyActivity(i.bookings, i.year, i.platform);
  const collections = i.trackPayments
    ? monthlyCollections(i.bookings, i.year, i.platform)
    : undefined;
  const values =
    i.mode === 'activity' || !collections ? activity.map((m) => m.netCents) : collections;
  const totalCents = total(values);
  return {
    year: i.year,
    ...filters(i),
    activity,
    ...(collections ? { collections } : {}),
    values,
    totalCents,
    monthlyAverageCents: monthlyAverage(totalCents),
  };
}

/** Total toutes années (année ignorée, R6) et évolution annuelle (V5). */
export function revenueDetails(i: RevenueInput): RevenueDetailsReport {
  const allTime = allTimeSummary(i.bookings, i.today, i.platform);
  return {
    ...filters(i),
    allTime: i.trackPayments ? allTime : { realized: allTime.realized, future: allTime.future },
    evolution: annualEvolution(i.bookings, i.today, i.platform, i.mode),
  };
}

/**
 * Comparaison des plateformes de l'année (I5, filtre de plateforme ignoré) : plateformes actives
 * et, si elles ont des réservations, désactivées (H4), dans l'ordre configuré.
 */
export function revenuePlatforms(i: RevenueInput): RevenuePlatformsReport {
  const used = new Set(i.bookings.map((b) => b.platform));
  const listed = i.platforms.filter((p) => p.active || used.has(p.id)).map((p) => p.id);
  return {
    year: i.year,
    ...platformComparison(i.bookings, i.year, listed),
    incomplete: incompleteCount(i.bookings, i.year, null),
  };
}
