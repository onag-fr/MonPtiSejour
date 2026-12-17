/**
 * Points d'accès des sauvegardes (V0.3.6.0, API_SPECIFICATION.md) : GET /backups (liste),
 * POST /backups (sauvegarde manuelle), GET /backups/status, GET /backups/:id/download (JSON non
 * chiffré, jamais mis en cache, ADR-069), POST /backups/validate et /backups/:id/validate
 * (analyse), POST /backups/import et /backups/:id/restore (restauration confirmée sous
 * maintenance, ADR-043). Le fichier importé est reçu tel quel (10 Mo au plus) ; la confirmation
 * porte son empreinte (`X-Backup-Sha256`) et l'acceptation des avertissements
 * (`X-Accept-Warnings: true`). Les opérations sensibles sont tracées avec le seul identifiant de
 * la sauvegarde (AB09, ADR-063).
 */
import { LIMITS } from '@monptisejour/shared/limits';
import express, { type Request, type Response, Router } from 'express';
import { parseBody } from '../configuration/routes';
import { BackupIdSchema, RestoreConfirmationSchema } from '../contracts';
import type { User } from '../identity';
import type { Logger } from '../logger';
import type { Persistence } from '../persistence';
import { HttpProblem } from '../problem';
import { publicAnalysis, type RestoreService } from './restore';
import { analyzeBackup } from './document';
import type { BackupService } from './service';

/** Chemins dont le corps est le fichier de sauvegarde brut (analyseur JSON global écarté). */
export const RAW_BACKUP_PATHS = ['/backups/validate', '/backups/import'];
const rawFile = express.text({ type: () => true, limit: LIMITS.fileBytes });

const fileOf = (req: Request) => {
  if (typeof req.body !== 'string' || !req.body)
    throw new HttpProblem(400, 'VALIDATION_ERROR', 'Fichier de sauvegarde absent.');
  return req.body;
};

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

export function backupsRouter(
  service: BackupService,
  restore: RestoreService,
  persistence: Persistence,
  logger: Logger,
) {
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
  r.post('/backups/validate', rawFile, (req, res) => {
    res.json(publicAnalysis(analyzeBackup(fileOf(req))));
  });
  r.post('/backups/:id/validate', async (req, res) => {
    res.json(publicAnalysis(await service.analyzeStored(backupIdParam(req))));
  });
  r.post('/backups/import', rawFile, async (req, res) => {
    const sha256 = req.get('x-backup-sha256') ?? '';
    const result = await restore.importFile(fileOf(req), {
      sha256,
      acceptWarnings: req.get('x-accept-warnings') === 'true',
    });
    trace(res, 'backup.import', result.restoreId);
    res.set('ETag', `"${result.version}"`).json(result);
  });
  r.post('/backups/:id/restore', async (req, res) => {
    const id = backupIdParam(req);
    const result = await restore.restoreStored(id, parseBody(RestoreConfirmationSchema, req));
    trace(res, 'backup.restore', id);
    res.set('ETag', `"${result.version}"`).json(result);
  });
  return r;
}
