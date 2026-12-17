/**
 * Télémétrie Application Insights (ADR-044, ADR-045) par la distribution Azure Monitor
 * OpenTelemetry, active seulement si APPLICATIONINSIGHTS_CONNECTION_STRING est défini (jamais en
 * développement ni dans les tests). Chargée avant l'application pour instrumenter les requêtes.
 *
 * Filtrage (AB09, ADR-063) : les paramètres d'adresse des requêtes entrantes ne sont jamais
 * envoyés. Ce filtrage neutralise aussi l'avis GHSA-3v2p-hm54-8qcq (instrumentation-http < 0.222.0
 * enregistre `url.query` des requêtes entrantes), non corrigeable par mise à jour tant que la
 * distribution 1.21.0 impose la plage 0.221.x (exception documentée, décision du propriétaire du
 * 14 décembre 2026 ; réexaminée en V0.3.6.0 : aucune version corrigée de la distribution, exception
 * maintenue jusqu'en 0.9.x, décision D5 du 17 décembre 2026).
 *
 * Authentification Entra de l'ingestion (ADR-045, V0.3.6.0) : avec
 * APPLICATIONINSIGHTS_AUTHENTICATION=entra, l'envoi s'authentifie par l'identité managée
 * AZURE_CLIENT_ID au lieu de la clé de la chaîne de connexion (vérification sur Azure en 0.9.x).
 */
import { ManagedIdentityCredential, type TokenCredential } from '@azure/identity';
import { Server, type ClientRequest, type IncomingMessage } from 'node:http';
import { createRequire } from 'node:module';
import { ConfigError } from './config';

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
export function telemetryOptions(connectionString: string, credential?: TokenCredential) {
  return {
    azureMonitorExporterOptions: { connectionString, ...(credential ? { credential } : {}) },
    samplingRatio: 1,
    enableLiveMetrics: false,
    instrumentationOptions: {
      http: { enabled: true, requestHook: redactIncomingRequest },
    },
  };
}

/**
 * Identité de l'ingestion : aucune (clé de la chaîne de connexion) sans réglage ; identité managée
 * avec APPLICATIONINSIGHTS_AUTHENTICATION=entra ; configuration incohérente refusée au démarrage.
 */
export function ingestionCredential(
  env: Record<string, string | undefined>,
  create: (clientId: string) => TokenCredential = (clientId) =>
    new ManagedIdentityCredential({ clientId }),
): TokenCredential | undefined {
  const mode = env.APPLICATIONINSIGHTS_AUTHENTICATION?.trim().toLowerCase();
  if (!mode) return undefined;
  if (mode !== 'entra')
    throw new ConfigError([
      'APPLICATIONINSIGHTS_AUTHENTICATION : seule la valeur « entra » est admise',
    ]);
  const clientId = env.AZURE_CLIENT_ID?.trim() ?? '';
  if (!GUID.test(clientId))
    throw new ConfigError(['AZURE_CLIENT_ID doit être le GUID de l’identité managée de données']);
  return create(clientId);
}

/**
 * Démarre la télémétrie si elle est configurée ; renvoie true si elle est active.
 *
 * L'instrumentation HTTP d'OpenTelemetry s'installe au premier `require('http')` qui suit son
 * activation (crochet CommonJS). Le serveur, regroupé en module ES, importe `node:http` sans
 * passer par `require` : sans le chargement explicite ci-dessous, aucune requête entrante n'est
 * tracée (constaté au POC Azure le 14 décembre 2026 : compteurs reçus, aucune requête). Le
 * correctif modifie en place `http.Server.prototype.emit`, partagé avec les imports ES.
 */
export async function startTelemetry(
  env: Record<string, string | undefined>,
  load: () => Promise<AzureMonitorModule> = () => import('@azure/monitor-opentelemetry'),
  requireModule: (id: string) => unknown = createRequire(import.meta.url),
  createCredential?: (clientId: string) => TokenCredential,
): Promise<boolean> {
  const connectionString = env.APPLICATIONINSIGHTS_CONNECTION_STRING?.trim();
  if (!connectionString) return false;
  const credential = ingestionCredential(env, createCredential);
  const { useAzureMonitor } = await load();
  useAzureMonitor(telemetryOptions(connectionString, credential));
  requireModule('node:http');
  requireModule('node:https');
  return true;
}

/** Vrai si les requêtes HTTP entrantes sont instrumentées (fonction enveloppée par OpenTelemetry). */
export function isHttpInstrumented(server: { prototype: { emit: unknown } } = Server): boolean {
  const emit = server.prototype.emit as { __wrapped?: boolean };
  return emit.__wrapped === true;
}
