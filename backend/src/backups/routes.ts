/**
 * Points d'accès des sauvegardes (V0.3.6.0, API_SPECIFICATION.md) : GET /backups (liste),
 * POST /backups (sauvegarde manuelle), GET /backups/status, GET /backups/:id/download (JSON non
 * chiffré, jamais mis en cache, ADR-069). Les opérations sensibles sont tracées avec le seul
 * identifiant de la sauvegarde (AB09, ADR-063).
 */
import { type Request, type Response, Router } from 'express';
import { BackupIdSchema } from '../contracts';
import type { User } from '../identity';
import type { Logger } from '../logger';
import type { Persistence } from '../persistence';
import { HttpProblem } from '../problem';
import type { BackupService } from './service';

export const backupIdParam = (req: Request) => {
  const id = String(req.params.id);
  if (!BackupIdSchema.safeParse(id).success) throw new HttpProblem(404, 'NOT_FOUND');
  return id;
};

export function traceOf(logger: Logger) {
  return (res: Response, operation: string, resourceId: string) =>
    logger.trace({
      operation,
      result: 'success',
      traceId: String(res.locals.traceId),
      userObjectId: (res.locals.user as User).objectId,
      resourceId,
    });
}

export function backupsRouter(service: BackupService, persistence: Persistence, logger: Logger) {
  const r = Router();
  const trace = traceOf(logger);
  r.use('/backups', (_req, _res, next) => {
    if (!persistence.isReady()) throw new HttpProblem(503, 'SERVICE_UNAVAILABLE');
    next();
  });
  r.get('/backups', async (_req, res) => {
    res.json({ backups: await service.list() });
  });
  r.post('/backups', async (_req, res) => {
    const info = await service.manual();
    trace(res, 'backup.create', info.id);
    res.status(201).json(info);
  });
  r.get('/backups/status', async (_req, res) => {
    res.json(await service.status());
  });
  r.get('/backups/:id/download', async (req, res) => {
    const id = backupIdParam(req);
    const content = await service.content(id);
    trace(res, 'backup.download', id);
    res
      .status(200)
      .type('application/json')
      .set('Content-Disposition', `attachment; filename="MonPtiSejour-Sauvegarde-${id}.json"`)
      .send(content);
  });
  return r;
}
