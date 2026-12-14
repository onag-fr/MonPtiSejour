/**
 * Télémétrie Application Insights (ADR-044, ADR-045) par la distribution Azure Monitor
 * OpenTelemetry, active seulement si APPLICATIONINSIGHTS_CONNECTION_STRING est défini (jamais en
 * développement ni dans les tests). Chargée avant l'application pour instrumenter les requêtes.
 *
 * Filtrage (AB09, ADR-063) : les paramètres d'adresse des requêtes entrantes ne sont jamais
 * envoyés. Ce filtrage neutralise aussi l'avis GHSA-3v2p-hm54-8qcq (instrumentation-http < 0.222.0
 * enregistre `url.query` des requêtes entrantes), non corrigeable par mise à jour tant que la
 * distribution 1.21.0 impose la plage 0.221.x (exception documentée, décision du propriétaire du
 * 14 décembre 2026, à réexaminer au plus tard en V0.3.6.0).
 */
import type { ClientRequest, IncomingMessage } from 'node:http';

/** Partie d'un span utilisée par le filtrage. */
export type AttributeSink = { setAttribute(key: string, value: string): unknown };

/** Remplace l'adresse d'une requête entrante par son seul chemin (sans paramètres). */
export function redactIncomingRequest(
  span: AttributeSink,
  request: ClientRequest | IncomingMessage,
) {
  // Requêtes sortantes : filtrées par la bibliothèque elle-même (redactedQueryParams).
  if (typeof (request as ClientRequest).getHeader === 'function') return;
  const incoming = request as IncomingMessage;
  const path = (incoming.url ?? '/').split('?')[0];
  const host = incoming.headers?.host ?? 'localhost';
  const scheme = incoming.headers?.['x-forwarded-proto'] === 'https' ? 'https' : 'http';
  // Conventions sémantiques anciennes et stables : toutes les formes de l'adresse.
  span.setAttribute('http.target', path);
  span.setAttribute('http.url', `${scheme}://${host}${path}`);
  span.setAttribute('url.path', path);
  span.setAttribute('url.full', `${scheme}://${host}${path}`);
  span.setAttribute('url.query', '');
}

type AzureMonitorModule = {
  useAzureMonitor(options: Record<string, unknown>): void;
};

/** Options de la distribution : échantillonnage désactivé (AB09), métriques en direct inactives. */
export function telemetryOptions(connectionString: string) {
  return {
    azureMonitorExporterOptions: { connectionString },
    samplingRatio: 1,
    enableLiveMetrics: false,
    instrumentationOptions: {
      http: { enabled: true, requestHook: redactIncomingRequest },
    },
  };
}

/** Démarre la télémétrie si elle est configurée ; renvoie true si elle est active. */
export async function startTelemetry(
  env: Record<string, string | undefined>,
  load: () => Promise<AzureMonitorModule> = () => import('@azure/monitor-opentelemetry'),
): Promise<boolean> {
  const connectionString = env.APPLICATIONINSIGHTS_CONNECTION_STRING?.trim();
  if (!connectionString) return false;
  const { useAzureMonitor } = await load();
  useAzureMonitor(telemetryOptions(connectionString));
  return true;
}
