/**
 * Revenus servis par l'API (V0.3.5.0, AB07, REVENUE_SPECIFICATION.md) : calculés à la demande par
 * les fonctions de `shared/revenue.ts`, appelées telles quelles (aucun calcul réimplémenté, aucune
 * table de revenus). « Aujourd'hui » est la date de l'hébergement (Europe/Paris, AUD-04). Suivi des
 * versements désactivé (E1) : champs d'encaissement absents, mode « collections » refusé (409).
 * Depuis V0.4.4.0 (décision D3), les réponses sont construites par `shared/revenueReports.ts`,
 * également utilisé par l'interface en mode local : mêmes chiffres par construction.
 */
import { PROPERTY_TIME_ZONE, wallClock } from '@monptisejour/shared/clock';
import type { Booking } from '@monptisejour/shared/domain';
import {
  type RevenueInput,
  revenueDetails,
  revenueMonthly,
  revenuePlatforms,
  revenueSummary,
} from '@monptisejour/shared/revenueReports';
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

export class RevenueService {
  private readonly now: () => Date;

  constructor(private readonly o: RevenueServiceOptions) {
    this.now = o.now ?? (() => new Date());
  }

  /**
   * Données et filtres d'une requête ; mode Encaissements refusé sans suivi des versements (E1).
   * Plateformes : toutes celles de la configuration, supprimées comprises (inactives), pour la
   * comparaison des plateformes ayant un historique (H4).
   */
  private async input(q: RevenueQuery): Promise<RevenueInput> {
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
      trackPayments: track,
      today,
      year: q.year ?? Number(today.slice(0, 4)),
      platform: q.platformId ?? null,
      mode,
      platforms: config.platforms.map((p) => ({ id: p.id, active: p.state === 'active' })),
    };
  }

  /** Synthèse : cartes, indicateurs (année et année précédente), répartition, années. */
  async summary(q: RevenueQuery): Promise<RevenueSummary> {
    return revenueSummary(await this.input(q));
  }

  /** Douze mois : activité, encaissements (si suivis), valeurs du mode, total et moyenne (R7). */
  async monthly(q: RevenueQuery): Promise<RevenueMonthly> {
    return revenueMonthly(await this.input(q));
  }

  /** Total toutes années (année ignorée, R6) et évolution annuelle (V5). */
  async details(q: RevenueQuery): Promise<RevenueDetails> {
    return revenueDetails(await this.input(q));
  }

  /** Comparaison des plateformes de l'année (I5, filtre de plateforme ignoré, H4). */
  async platforms(q: RevenueQuery): Promise<RevenuePlatforms> {
    return revenuePlatforms(await this.input(q));
  }
}
