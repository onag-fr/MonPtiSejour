/**
 * Point d'entrée du backend : configuration, télémétrie, journalisation, écoute. Sans
 * configuration explicite du frontend, le dossier `public/` voisin du serveur compilé est servi
 * s'il existe (paquet ZIP : `server/server.js` et `public/`). Vérifié par
 * backend/scripts/smoke-test.mjs (hors couverture des tests unitaires).
 *
 * La télémétrie démarre avant le chargement de l'application (import dynamique), pour que
 * l'instrumentation des requêtes HTTP soit en place. Le stockage s'initialise en arrière-plan
 * (V0.3.3.0) : le serveur écoute aussitôt, la santé répond 503 jusqu'à la fin de l'initialisation.
 */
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
  const { createPersistence, initializeWithRetry } = await import('./persistence');
  const persistence = createPersistence(config.storage);
  const app = createApp({ config, logger, persistence });
  void initializeWithRetry(persistence, logger);
  app.listen(config.port, () =>
    logger.info('started', {
      version: manifest.version,
      env: config.env,
      authMode: config.authMode,
      port: config.port,
      frontend: !!config.frontendDist,
      telemetry,
      httpInstrumented: isHttpInstrumented(),
      storage: config.storage.kind,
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
