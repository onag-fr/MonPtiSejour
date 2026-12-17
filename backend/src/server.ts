/**
 * Point d'entrée du backend : configuration, télémétrie, journalisation, écoute. Sans
 * configuration explicite du frontend, le dossier `public/` voisin du serveur compilé est servi
 * s'il existe (paquet ZIP : `server/server.js` et `public/`). Vérifié par
 * backend/scripts/smoke-test.mjs (hors couverture des tests unitaires).
 *
 * La télémétrie démarre avant le chargement de l'application (import dynamique), pour que
 * l'instrumentation des requêtes HTTP soit en place. Le stockage s'initialise en arrière-plan
 * (V0.3.3.0) : le serveur écoute aussitôt, la santé répond 503 jusqu'à la fin de l'initialisation.
 * Les tâches planifiées (V0.3.6.0) démarrent une fois le stockage initialisé.
 */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ConfigError, createClock, loadConfig } from './config';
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
  const { backupService, createApp, privacyService, restoreService } = await import('./app');
  const { createPersistence, initializeWithRetry } = await import('./persistence');
  const { Scheduler } = await import('./jobs/scheduler');
  const persistence = createPersistence(config.storage);
  // Tâches planifiées (V0.3.6.0) : après l'initialisation du stockage, puis toutes les 15 min.
  // Heure réelle, ou simulée en démonstration (V0.4.6.0) : la même pour tous les services.
  const clock = createClock(config);
  const now = clock.now;
  const backups = backupService(persistence, logger, now);
  const privacy = privacyService(persistence, logger, now);
  const restore = restoreService(persistence, backups, logger, {
    anonymize: () => privacy.run({ duringRestore: true }),
    now,
  });
  const app = createApp({
    config,
    logger,
    persistence,
    services: { backups, restore, privacy },
    clock,
  });
  const scheduler = new Scheduler(
    [
      { name: 'restore_resume', run: () => restore.resume() },
      { name: 'daily_backup', run: () => backups.runDaily() },
      { name: 'anonymization', run: () => privacy.run() },
    ],
    logger,
  );
  void initializeWithRetry(persistence, logger).then((ready) => {
    if (!ready) return;
    scheduler.start();
    void scheduler.tick();
  });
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
      simulatedClock: !!config.simulatedNow,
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
