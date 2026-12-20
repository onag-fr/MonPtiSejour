/**
 * Application Express (monolithe modulaire, ADR-012) : API `/api/v1` et frontend compilé sur la
 * même origine (ADR-037). Construite sans écoute réseau pour les tests (Supertest).
 */
import express, { type Router } from 'express';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import manifest from '../../version.json';
import { RestoreService, type RestoreServiceOptions } from './backups/restore';
import { backupsRouter, RAW_BACKUP_PATHS } from './backups/routes';
import { BackupService } from './backups/service';
import { type Config, createClock, type ServerClock } from './config';
import { demoRouter } from './demo/routes';
import { configurationRouter } from './configuration/routes';
import { ConfigurationService } from './configuration/service';
import type { Health, Me } from './contracts';
import { authenticate, loginRedirect, type User } from './identity';
import { requestLogging, type Logger } from './logger';
import type { Persistence } from './persistence';
import { reservationsRouter } from './planning/routes';
import { privacyRouter } from './privacy/routes';
import { PrivacyService } from './privacy/service';
import { revenuesRouter } from './revenues/routes';
import { RevenueService } from './revenues/service';
import { ReservationService } from './planning/service';
import { checklistRouter } from './checklist/routes';
import { ChecklistService } from './checklist/service';
import { tasksRouter } from './tasks/routes';
import { TaskService } from './tasks/service';
import { apiNotFound, errorHandler } from './problem';
import { csrfProtection, noStore, securityHeaders } from './security';

/** Taille maximale d'un corps JSON (la restauration de sauvegarde aura sa propre limite). */
export const JSON_BODY_LIMIT = '1mb';

/** Service des sauvegardes (application et planification, V0.3.6.0). */
export const backupService = (persistence: Persistence, logger: Logger, now?: () => Date) =>
  new BackupService({
    configuration: persistence.configuration,
    planning: persistence.planning,
    tasks: persistence.tasks,
    assets: persistence.assets,
    backups: persistence.backups,
    productVersion: manifest.version,
    logger,
    now,
  });

/** Service d'anonymisation (application et planification, V0.3.6.0). */
export const privacyService = (persistence: Persistence, logger: Logger, now?: () => Date) =>
  new PrivacyService({
    planning: persistence.planning,
    configuration: persistence.configuration,
    logger,
    now,
  });

/** Service de restauration (application et reprise planifiée, V0.3.6.0). */
export const restoreService = (
  persistence: Persistence,
  backups: BackupService,
  logger: Logger,
  extra: Pick<RestoreServiceOptions, 'anonymize' | 'now'> = {},
) =>
  new RestoreService({
    configuration: persistence.configuration,
    planning: persistence.planning,
    tasks: persistence.tasks,
    assets: persistence.assets,
    backups,
    logger,
    ...extra,
  });

export type AppOptions = {
  config: Config;
  logger: Logger;
  /** Persistance (V0.3.3.0) ; absente : santé toujours disponible (tests sans stockage). */
  persistence?: Persistence;
  /** Routes authentifiées supplémentaires (modules des lots suivants, tests). */
  routers?: Router[];
  /**
   * Services partagés avec la planification (V0.3.6.0) : une seule instance par processus, pour
   * qu'une restauration demandée et sa reprise planifiée soient sérialisées.
   */
  services?: { backups: BackupService; restore: RestoreService; privacy: PrivacyService };
  /** Horloge partagée avec les tâches planifiées (V0.4.6.1) ; créée d'après la configuration sinon. */
  clock?: ServerClock;
};

export function createApp({
  config,
  logger,
  persistence,
  routers = [],
  services,
  clock = createClock(config),
}: AppOptions) {
  const app = express();
  // Heure réelle, ou simulée en démonstration (V0.4.6.0), déplaçable (V0.4.6.1).
  const now = clock.now;
  app.disable('x-powered-by');
  app.use(requestLogging(logger));
  app.use(securityHeaders());

  const api = express.Router();
  api.use(noStore);
  // Santé publique minimale, exclue d'Easy Auth (AB12) : aucune information.
  api.get('/health', (_req, res) => {
    const ready = !persistence || persistence.isReady();
    const body: Health = { status: ready ? 'ok' : 'unavailable' };
    res.status(ready ? 200 : 503).json(body);
  });
  api.use(authenticate(config, logger));
  api.use(csrfProtection(config));
  const json = express.json({ limit: JSON_BODY_LIMIT });
  // Fichier de sauvegarde reçu tel quel par sa route (10 Mo au plus, V0.3.6.0).
  api.use((req, res, next) =>
    RAW_BACKUP_PATHS.includes(req.path) ? next() : json(req, res, next),
  );
  // Déconnexion proposée seulement derrière Easy Auth (V0.9.1.0, décision E4).
  const signOut = config.authMode === 'easyauth';
  api.get('/me', (_req, res) => {
    const user = res.locals.user as User;
    const body: Me = { objectId: user.objectId, name: user.name, signOut };
    res.json(body);
  });
  if (persistence)
    api.use(
      configurationRouter(
        new ConfigurationService({
          configuration: persistence.configuration,
          planning: persistence.planning,
          tasks: persistence.tasks,
          assets: persistence.assets,
          productVersion: manifest.version,
          signOut,
          now,
        }),
        persistence,
      ),
    );
  if (persistence)
    api.use(
      reservationsRouter(
        new ReservationService({
          planning: persistence.planning,
          configuration: persistence.configuration,
          now,
        }),
        persistence,
        logger,
      ),
    );
  if (persistence)
    api.use(
      checklistRouter(
        new ChecklistService({
          planning: persistence.planning,
          configuration: persistence.configuration,
          now,
        }),
        persistence,
        logger,
      ),
    );
  if (persistence)
    api.use(
      tasksRouter(
        new TaskService({
          tasks: persistence.tasks,
          configuration: persistence.configuration,
          now,
        }),
        persistence,
        logger,
      ),
    );
  if (persistence)
    api.use(
      revenuesRouter(
        new RevenueService({
          planning: persistence.planning,
          configuration: persistence.configuration,
          now,
        }),
        persistence,
      ),
    );
  if (persistence) {
    const privacy = services?.privacy ?? privacyService(persistence, logger, now);
    const backups = services?.backups ?? backupService(persistence, logger, now);
    const restore =
      services?.restore ??
      restoreService(persistence, backups, logger, {
        anonymize: () => privacy.run({ duringRestore: true }),
        now,
      });
    api.use(privacyRouter(privacy, persistence, logger));
    api.use(backupsRouter(backups, restore, persistence, logger));
  }
  // Heure de démonstration (V0.4.6.1) : route absente hors heure simulée.
  api.use(demoRouter(clock, logger));
  routers.forEach((r) => api.use(r));
  api.use(apiNotFound);
  app.use('/api/v1', api);
  app.use('/api', noStore, apiNotFound);

  // Frontend compilé : fichiers statiques, puis index.html pour toute adresse de l'application.
  if (config.frontendDist) {
    const dist = resolve(config.frontendDist);
    const index = join(dist, 'index.html');
    if (!existsSync(index)) throw Error(`Frontend compilé introuvable : ${index}`);
    app.use(express.static(dist, { index: false }));
    app.get(/^(?!\/api(\/|$)).*/, loginRedirect(config), (_req, res) => {
      res.set('Cache-Control', 'no-cache');
      res.sendFile(index);
    });
  }

  app.use(errorHandler(logger));
  return app;
}
