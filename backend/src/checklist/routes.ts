/**
 * Points d'accès des checklists de préparation (V0.9.2.0, API_SPECIFICATION.md) :
 * GET /reservations/:id/checklist (lecture seule, aucune création), POST (initialisation
 * idempotente : 201 créée, 200 existante), puis opérations ciblées par tâche (POST, PATCH, DELETE
 * /reservations/:id/checklist/tasks[/:taskId]) sans If-Match, fusionnées par le serveur (ADR-070).
 * Traçabilité avec les seuls identifiants (AB09), jamais les libellés.
 */
import { type Request, type Response, Router } from 'express';
import { parseBody } from '../configuration/routes';
import { ChecklistTaskCreateSchema, ChecklistTaskUpdateSchema, IdSchema } from '../contracts';
import type { User } from '../identity';
import type { Logger } from '../logger';
import type { Persistence } from '../persistence';
import { HttpProblem } from '../problem';
import type { ChecklistService } from './service';

const param = (req: Request, name: 'id' | 'taskId') => {
  const v = String(req.params[name]);
  if (!IdSchema.safeParse(v).success)
    throw new HttpProblem(404, name === 'id' ? 'NOT_FOUND' : 'TASK_NOT_FOUND');
  return v;
};

export function checklistRouter(
  service: ChecklistService,
  persistence: Persistence,
  logger: Logger,
) {
  const r = Router();
  const trace = (res: Response, operation: string, resourceId: string) =>
    logger.trace({
      operation,
      result: 'success',
      traceId: String(res.locals.traceId),
      userObjectId: (res.locals.user as User).objectId,
      resourceId,
    });

  r.use('/reservations/:id/checklist', (_req, _res, next) => {
    if (!persistence.isReady()) throw new HttpProblem(503, 'SERVICE_UNAVAILABLE');
    next();
  });
  r.get('/reservations/:id/checklist', async (req, res) => {
    res.json(await service.get(param(req, 'id')));
  });
  r.post('/reservations/:id/checklist', async (req, res) => {
    const id = param(req, 'id');
    const { created, checklist } = await service.initialize(id);
    if (created) trace(res, 'checklist.initialize', id);
    res.status(created ? 201 : 200).json({ checklist });
  });
  r.post('/reservations/:id/checklist/tasks', async (req, res) => {
    const id = param(req, 'id');
    const task = parseBody(ChecklistTaskCreateSchema, req);
    const checklist = await service.operate(id, { type: 'add', task });
    trace(res, 'checklist.task.add', id);
    res.json({ checklist });
  });
  r.patch('/reservations/:id/checklist/tasks/:taskId', async (req, res) => {
    const id = param(req, 'id');
    const taskId = param(req, 'taskId');
    const changes = parseBody(ChecklistTaskUpdateSchema, req);
    const checklist = await service.operate(id, { type: 'update', taskId, ...changes });
    trace(res, 'checklist.task.update', id);
    res.json({ checklist });
  });
  r.delete('/reservations/:id/checklist/tasks/:taskId', async (req, res) => {
    const id = param(req, 'id');
    const checklist = await service.operate(id, { type: 'delete', taskId: param(req, 'taskId') });
    trace(res, 'checklist.task.delete', id);
    res.json({ checklist });
  });
  return r;
}
