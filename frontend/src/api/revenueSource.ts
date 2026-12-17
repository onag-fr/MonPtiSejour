/**
 * Revenus affichés (V0.4.4.0, décisions D2, D5 et D6) : lus sur le serveur (`/revenues/*`),
 * réponses construites par `shared/revenueReports.ts`. Depuis V0.4.6.0, plus de calcul local.
 */
import type { RevenueMode } from '@monptisejour/shared/revenue';
import type {
  RevenueDetailsReport,
  RevenueMonthlyReport,
  RevenuePlatformsReport,
  RevenueSummaryReport,
} from '@monptisejour/shared/revenueReports';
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
