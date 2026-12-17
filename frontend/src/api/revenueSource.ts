/**
 * Revenus affichés (V0.4.4.0, décisions D2, D3, D5 et D6) : calculés dans le navigateur en mode
 * local, lus sur le serveur (`/revenues/*`) en mode `api`. Les deux chemins produisent les mêmes
 * réponses, construites par `shared/revenueReports.ts`.
 */
import type { Booking } from '@monptisejour/shared/domain';
import type { RevenueMode } from '@monptisejour/shared/revenue';
import {
  type RevenueDetailsReport,
  type RevenueInput,
  revenueDetails,
  type RevenueMonthlyReport,
  revenueMonthly,
  type RevenuePlatformsReport,
  revenuePlatforms,
  type RevenueSummaryReport,
  revenueSummary,
} from '@monptisejour/shared/revenueReports';
import type { Settings } from '@monptisejour/shared/settings';
import { ApiError, type ApiClient } from './client';

export type RevenueReportName = 'summary' | 'monthly' | 'details' | 'platforms';
export type RevenueReports = {
  summary: RevenueSummaryReport;
  monthly?: RevenueMonthlyReport;
  details?: RevenueDetailsReport;
  platforms?: RevenuePlatformsReport;
};
export type RevenueRequest = { year: number; platform: string | null; mode: RevenueMode };

/** Réponses nécessaires à chaque onglet ; la synthèse donne toujours les années du filtre. */
export function reportsFor(tab: 'summary' | 'details' | 'platforms'): RevenueReportName[] {
  if (tab === 'summary') return ['summary', 'monthly'];
  if (tab === 'details') return ['summary', 'monthly', 'details'];
  return ['summary', 'platforms'];
}

const BUILDERS = {
  summary: revenueSummary,
  monthly: revenueMonthly,
  details: revenueDetails,
  platforms: revenuePlatforms,
} as const;

/** Mode local : réponses calculées dans le navigateur, sans délai. */
export function localReports(
  names: RevenueReportName[],
  r: RevenueRequest,
  bookings: Booking[],
  settings: Settings,
  today: string,
): RevenueReports {
  const input: RevenueInput = {
    bookings,
    trackPayments: settings.trackPayments,
    today,
    year: r.year,
    platform: r.platform,
    mode: r.mode,
    platforms: settings.platforms.map((p) => ({ id: p.id, active: p.active })),
  };
  return Object.fromEntries(names.map((n) => [n, BUILDERS[n](input)])) as unknown as RevenueReports;
}

/** Adresse d'une réponse : filtres en paramètres, plateforme absente pour « toutes ». */
export function revenuePath(name: RevenueReportName, r: RevenueRequest): string {
  const q = new URLSearchParams({ year: String(r.year), mode: r.mode });
  if (r.platform !== null) q.set('platformId', r.platform);
  return `/revenues/${name}?${q.toString()}`;
}

/** Message d'un échec de lecture des revenus, sans donnée technique (D5). */
export function revenueFailure(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.kind === 'session')
      return 'Session expirée : reconnectez-vous, puis cliquez sur « Réessayer ».';
    if (err.kind === 'forbidden') return 'Accès refusé : ce compte n’est pas autorisé.';
    if (err.kind === 'network') return 'Serveur injoignable : revenus indisponibles.';
  } else return 'Serveur injoignable : revenus indisponibles.';
  return 'Revenus indisponibles pour le moment.';
}

/**
 * Mode `api` : réponses lues sur le serveur, gardées tant que les données affichées ne changent
 * pas (D6). `generation` : objet remplacé à chaque changement des données (réservations ou
 * paramètres enregistrés ici ou ailleurs) ; une nouvelle génération oublie les réponses gardées.
 */
export function apiRevenueSource(client: ApiClient) {
  const cache = new WeakMap<object, Map<string, Promise<unknown>>>();
  return {
    async load(
      names: RevenueReportName[],
      r: RevenueRequest,
      generation: object,
    ): Promise<RevenueReports> {
      let kept = cache.get(generation);
      if (!kept) cache.set(generation, (kept = new Map()));
      const store = kept;
      const values = await Promise.all(
        names.map((n) => {
          const path = revenuePath(n, r);
          let pending = store.get(path);
          if (!pending) {
            pending = client.get(path).then((res) => res.data);
            // Échec : oublié, pour que « Réessayer » relance la lecture.
            pending.catch(() => store.delete(path));
            store.set(path, pending);
          }
          return pending;
        }),
      );
      return Object.fromEntries(names.map((n, i) => [n, values[i]])) as RevenueReports;
    },
  };
}
export type ApiRevenueSource = ReturnType<typeof apiRevenueSource>;
