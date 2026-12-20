/**
 * Points d'accès des tâches de l'hébergement (V0.9.3.0, API_SPECIFICATION.md, ADR-071) :
 * GET /tasks (lecture permise même désactivée), GET /tasks/:id, POST /tasks (identifiant du
 * client, idempotente), PATCH /tasks/:id et DELETE /tasks/:id avec If-Match (révision), actions
 * POST /tasks/:id/complete et /reopen sans If-Match (idempotentes, T4). ETag : révision de la
 * tâche. Traçabilité avec les seuls identifiants (AB09), jamais l'intitulé ni la description.
 */
import { type Request, type Response, Router } from 'express';
import type { Task } from '@monptisejour/shared/tasks';
import { expectedVersion, parseBody } from '../configuration/routes';
import { IdSchema, TaskCreateSchema, TaskUpdateSchema } from '../contracts';
import type { User } from '../identity';
import type { Logger } from '../logger';
import type { Persistence } from '../persistence';
import { HttpProblem } from '../problem';
import type { TaskService } from './service';

const idParam = (req: Request) => {
  const v = String(req.params.id);
  if (!IdSchema.safeParse(v).success) throw new HttpProblem(404, 'NOT_FOUND');
  return v;
};
const withTask = (res: Response, status: number, task: Task) =>
  res.status(status).set('ETag', `"${task.revision}"`).json({ task });

export function tasksRouter(service: TaskService, persistence: Persistence, logger: Logger) {
  const r = Router();
  const trace = (res: Response, operation: string, resourceId: string) =>
    logger.trace({
      operation,
      result: 'success',
      traceId: String(res.locals.traceId),
      userObjectId: (res.locals.user as User).objectId,
      resourceId,
    });

  r.use('/tasks', (_req, _res, next) => {
    if (!persistence.isReady()) throw new HttpProblem(503, 'SERVICE_UNAVAILABLE');
    next();
  });
  r.get('/tasks', async (_req, res) => {
    res.json({ tasks: await service.list() });
  });
  r.get('/tasks/:id', async (req, res) => {
    withTask(res, 200, await service.get(idParam(req)));
  });
  r.post('/tasks', async (req, res) => {
    const { id, title, description, categoryId } = parseBody(TaskCreateSchema, req);
    const { created, task } = await service.create(id, {
      title,
      description: description ?? null,
      categoryId: categoryId ?? null,
    });
    if (created) trace(res, 'task.create', id);
    withTask(res, created ? 201 : 200, task);
  });
  r.patch('/tasks/:id', async (req, res) => {
    const id = idParam(req);
    const revision = expectedVersion(req);
    const task = await service.update(id, revision, parseBody(TaskUpdateSchema, req));
    trace(res, 'task.update', id);
    withTask(res, 200, task);
  });
  r.post('/tasks/:id/complete', async (req, res) => {
    const id = idParam(req);
    const task = await service.setDone(id, true);
    trace(res, 'task.complete', id);
    withTask(res, 200, task);
  });
  r.post('/tasks/:id/reopen', async (req, res) => {
    const id = idParam(req);
    const task = await service.setDone(id, false);
    trace(res, 'task.reopen', id);
    withTask(res, 200, task);
  });
  r.delete('/tasks/:id', async (req, res) => {
    const id = idParam(req);
    await service.remove(id, expectedVersion(req));
    trace(res, 'task.delete', id);
    res.status(204).end();
  });
  return r;
}
