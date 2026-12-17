/**
 * Revenus servis par l'API (V0.3.5.0, AB07, REVENUE_SPECIFICATION.md) : calculés à la demande par
 * les fonctions de `shared/revenue.ts`, appelées telles quelles (aucun calcul réimplémenté, aucune
 * table de revenus). « Aujourd'hui » est la date de l'hébergement (Europe/Paris, AUD-04). Suivi des
 * versements désactivé (E1) : champs d'encaissement absents, mode « collections » refusé (409).
 */
import { PROPERTY_TIME_ZONE, wallClock } from '@monptisejour/shared/clock';
import type { Booking } from '@monptisejour/shared/domain';
import {
  allTimeSummary,
  annualEvolution,
  incompleteCount,
  monthlyActivity,
  monthlyAverage,
  monthlyCollections,
  platformBreakdown,
  platformComparison,
  revenueYears,
  total,
  type YearIndicators,
  yearIndicators,
} from '@monptisejour/shared/revenue';
import type { ConfigurationSnapshot } from '../configuration/model';
import { type ConfigurationRepository, NotInitializedError } from '../configuration/repository';
import type {
  RevenueDetails,
  RevenueMonthly,
  RevenuePlatforms,
  RevenueQuery,
  RevenueSummary,
} from '../contracts';
import type { PlanningRepository } from '../planning/repository';
import { HttpProblem } from '../problem';

export type RevenueServiceOptions = {
  planning: PlanningRepository;
  configuration: ConfigurationRepository;
  now?: () => Date;
};

type Context = {
  bookings: Booking[];
  config: ConfigurationSnapshot;
  track: boolean;
  today: string;
  year: number;
  platform: string | null;
  mode: 'activity' | 'collections';
};

/** Indicateurs sans les encaissements si le suivi des versements est désactivé (E1). */
const indicators = (i: YearIndicators, track: boolean) => {
  if (track) return i;
  const { receivedCents: _r, ...rest } = i;
  return rest;
};

export class RevenueService {
  private readonly now: () => Date;

  constructor(private readonly o: RevenueServiceOptions) {
    this.now = o.now ?? (() => new Date());
  }

  private async context(q: RevenueQuery): Promise<Context> {
    let config: ConfigurationSnapshot;
    let bookings: Booking[];
    try {
      config = await this.o.configuration.read();
      bookings = (await this.o.planning.read()).reservations.map((r) => r.booking);
    } catch (err) {
      if (err instanceof NotInitializedError) throw new HttpProblem(503, 'SERVICE_UNAVAILABLE');
      throw err;
    }
    const track = config.settings.trackPayments;
    const mode = q.mode ?? 'activity';
    if (mode === 'collections' && !track)
      throw new HttpProblem(
        409,
        'PAYMENT_TRACKING_DISABLED',
        'Suivi des versements désactivé : mode Encaissements indisponible.',
      );
    const today = wallClock(this.now(), PROPERTY_TIME_ZONE).date;
    return {
      bookings,
      config,
      track,
      today,
      year: q.year ?? Number(today.slice(0, 4)),
      platform: q.platformId ?? null,
      mode,
    };
  }

  /** Synthèse : cartes, indicateurs (année et année précédente), répartition, années. */
  async summary(q: RevenueQuery): Promise<RevenueSummary> {
    const c = await this.context(q);
    const activity = monthlyActivity(c.bookings, c.year, c.platform);
    const allTime = allTimeSummary(c.bookings, c.today, c.platform);
    return {
      year: c.year,
      platformId: c.platform,
      mode: c.mode,
      trackPayments: c.track,
      years: revenueYears(c.bookings, Number(c.today.slice(0, 4))),
      totals: {
        netCents: total(activity.map((m) => m.netCents)),
        grossCents: total(activity.map((m) => m.grossCents)),
        commissionCents: total(activity.map((m) => m.commissionCents)),
        ...(c.track
          ? { receivedCents: total(monthlyCollections(c.bookings, c.year, c.platform)) }
          : {}),
      },
      indicators: {
        current: indicators(yearIndicators(c.bookings, c.year, c.platform, c.today), c.track),
        previous: indicators(yearIndicators(c.bookings, c.year - 1, c.platform, c.today), c.track),
      },
      breakdown: platformBreakdown(c.bookings, c.year, c.mode),
      incomplete: incompleteCount(c.bookings, c.year, c.platform),
      ...(c.track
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
  async monthly(q: RevenueQuery): Promise<RevenueMonthly> {
    const c = await this.context(q);
    const activity = monthlyActivity(c.bookings, c.year, c.platform);
    const collections = c.track ? monthlyCollections(c.bookings, c.year, c.platform) : undefined;
    const values = c.mode === 'activity' ? activity.map((m) => m.netCents) : collections!;
    const totalCents = total(values);
    return {
      year: c.year,
      platformId: c.platform,
      mode: c.mode,
      trackPayments: c.track,
      activity,
      ...(collections ? { collections } : {}),
      values,
      totalCents,
      monthlyAverageCents: monthlyAverage(totalCents),
    };
  }

  /** Total toutes années (année ignorée, R6) et évolution annuelle (V5). */
  async details(q: RevenueQuery): Promise<RevenueDetails> {
    const c = await this.context(q);
    const allTime = allTimeSummary(c.bookings, c.today, c.platform);
    return {
      platformId: c.platform,
      mode: c.mode,
      trackPayments: c.track,
      allTime: c.track ? allTime : { realized: allTime.realized, future: allTime.future },
      evolution: annualEvolution(c.bookings, c.today, c.platform, c.mode),
    };
  }

  /**
   * Comparaison des plateformes de l'année (I5, filtre de plateforme ignoré) : plateformes actives
   * et, si elles ont des réservations, désactivées ou supprimées (H4), dans l'ordre configuré.
   */
  async platforms(q: RevenueQuery): Promise<RevenuePlatforms> {
    const c = await this.context(q);
    const used = new Set(c.bookings.map((b) => b.platform));
    const listed = c.config.platforms
      .filter((p) => p.state === 'active' || used.has(p.id))
      .map((p) => p.id);
    return { year: c.year, ...platformComparison(c.bookings, c.year, listed) };
  }
}
