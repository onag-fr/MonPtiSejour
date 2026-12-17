/**
 * Application Express (monolithe modulaire, ADR-012) : API `/api/v1` et frontend compilé sur la
 * même origine (ADR-037). Construite sans écoute réseau pour les tests (Supertest).
 */
import express, { type Router } from 'express';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import manifest from '../../version.json';
import { backupsRouter } from './backups/routes';
import { BackupService } from './backups/service';
import type { Config } from './config';
import { configurationRouter } from './configuration/routes';
import { ConfigurationService } from './configuration/service';
import type { Health, Me } from './contracts';
import { authenticate, type User } from './identity';
import { requestLogging, type Logger } from './logger';
import type { Persistence } from './persistence';
import { reservationsRouter } from './planning/routes';
import { revenuesRouter } from './revenues/routes';
import { RevenueService } from './revenues/service';
import { ReservationService } from './planning/service';
import { apiNotFound, errorHandler } from './problem';
import { csrfProtection, noStore, securityHeaders } from './security';

/** Taille maximale d'un corps JSON (la restauration de sauvegarde aura sa propre limite). */
export const JSON_BODY_LIMIT = '1mb';

/** Service des sauvegardes (application et planification, V0.3.6.0). */
export const backupService = (persistence: Persistence, logger: Logger, now?: () => Date) =>
  new BackupService({
    configuration: persistence.configuration,
    planning: persistence.planning,
    assets: persistence.assets,
    backups: persistence.backups,
    productVersion: manifest.version,
    logger,
    now,
  });

export type AppOptions = {
  config: Config;
  logger: Logger;
  /** Persistance (V0.3.3.0) ; absente : santé toujours disponible (tests sans stockage). */
  persistence?: Persistence;
  /** Routes authentifiées supplémentaires (modules des lots suivants, tests). */
  routers?: Router[];
};

export function createApp({ config, logger, persistence, routers = [] }: AppOptions) {
  const app = express();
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
  api.use(express.json({ limit: JSON_BODY_LIMIT }));
  api.get('/me', (_req, res) => {
    const user = res.locals.user as User;
    const body: Me = { objectId: user.objectId, name: user.name };
    res.json(body);
  });
  if (persistence)
    api.use(
      configurationRouter(
        new ConfigurationService({
          configuration: persistence.configuration,
          planning: persistence.planning,
          assets: persistence.assets,
          productVersion: manifest.version,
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
        }),
        persistence,
      ),
    );
  if (persistence) api.use(backupsRouter(backupService(persistence, logger), persistence, logger));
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
    app.get(/^(?!\/api(\/|$)).*/, (_req, res) => {
      res.set('Cache-Control', 'no-cache');
      res.sendFile(index);
    });
  }

  app.use(errorHandler(logger));
  return app;
}
