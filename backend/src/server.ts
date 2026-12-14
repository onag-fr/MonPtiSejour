/**
 * Point d'entrée du backend : configuration, télémétrie, journalisation, écoute. Sans
 * configuration explicite du frontend, le dossier `public/` voisin du serveur compilé est servi
 * s'il existe (paquet ZIP : `server/server.js` et `public/`). Vérifié par
 * backend/scripts/smoke-test.mjs (hors couverture des tests unitaires).
 *
 * La télémétrie démarre avant le chargement de l'application (import dynamique), pour que
 * l'instrumentation des requêtes HTTP soit en place.
 */
import type { Router } from 'express';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ConfigError, loadConfig } from './config';
import { createLogger } from './logger';
import { isHttpInstrumented, startTelemetry } from './telemetry';
import manifest from '../../version.json';

const packagedFrontend = fileURLToPath(new URL('../public', import.meta.url));

try {
  const env = { ...process.env };
  if (!env.FRONTEND_DIST && existsSync(packagedFrontend)) env.FRONTEND_DIST = packagedFrontend;
  const config = loadConfig(env);
  const logger = createLogger(config.logLevel);
  const telemetry = await startTelemetry(env);
  const { createApp } = await import('./app');
  const routers: Router[] = [];
  if (config.poc) {
    const { pocRouter } = await import('./pocDiagnostics');
    const { createAzureStorageProbe } = await import('./azureStorageProbe');
    routers.push(pocRouter(createAzureStorageProbe(config.poc), logger));
  }
  const app = createApp({ config, logger, routers });
  app.listen(config.port, () =>
    logger.info('started', {
      version: manifest.version,
      env: config.env,
      authMode: config.authMode,
      port: config.port,
      frontend: !!config.frontendDist,
      telemetry,
      httpInstrumented: isHttpInstrumented(),
      pocDiagnostics: !!config.poc,
    }),
  );
} catch (err) {
  const issues = err instanceof ConfigError ? err.issues : ['erreur au démarrage'];
  process.stderr.write(
    JSON.stringify({
      time: new Date().toISOString(),
      level: 'error',
      message: 'startup_failed',
      issues,
    }) + '\n',
  );
  process.exit(1);
}
