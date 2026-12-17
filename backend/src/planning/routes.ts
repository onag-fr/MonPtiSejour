/**
 * Points d'accès des réservations (V0.3.4.0, API_SPECIFICATION.md) : GET /reservations (filtres),
 * POST /reservations (identifiant fourni par le client ; création rejouée : 409 ALREADY_EXISTS),
 * GET, PUT et DELETE /reservations/:id. La révision de la réservation est l'ETag `"<n>"`
 * (décision 2) ; modification et suppression exigent If-Match (428 sinon, 412 si périmée). Les
 * écritures sont tracées avec le seul identifiant de la réservation (AB09, ADR-063).
 */
import { type Request, type Response, Router } from 'express';
import { expectedVersion, parseBody } from '../configuration/routes';
import {
  IdSchema,
  ReservationCreateSchema,
  ReservationFieldsSchema,
  ReservationQuerySchema,
} from '../contracts';
import type { User } from '../identity';
import type { Logger } from '../logger';
import type { Persistence } from '../persistence';
import { HttpProblem } from '../problem';
import type { ReservationResult, ReservationService } from './service';

const idParam = (req: Request) => {
  const id = String(req.params.id);
  if (!IdSchema.safeParse(id).success) throw new HttpProblem(404, 'NOT_FOUND');
  return id;
};

/** Filtres de la liste ; un paramètre inconnu ou invalide est refusé sans renvoyer sa valeur. */
function parseQuery(req: Request) {
  const parsed = ReservationQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    const fields = [...new Set(parsed.error.issues.map((i) => i.path.join('.') || '(requête)'))];
    throw new HttpProblem(400, 'INVALID_QUERY', `Paramètres invalides : ${fields.join(', ')}`);
  }
  return parsed.data;
}

export function reservationsRouter(
  service: ReservationService,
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
  const send = (res: Response, statusCode: number, body: ReservationResult) =>
    res.status(statusCode).set('ETag', `"${body.version}"`).json(body);

  // Stockage pas encore initialisé : indisponible, sans détail (AB12).
  r.use('/reservations', (_req, _res, next) => {
    if (!persistence.isReady()) throw new HttpProblem(503, 'SERVICE_UNAVAILABLE');
    next();
  });

  r.get('/reservations', async (req, res) => {
    res.json({ reservations: await service.list(parseQuery(req)) });
  });
  r.post('/reservations', async (req, res) => {
    const result = await service.create(parseBody(ReservationCreateSchema, req));
    trace(res, 'reservation.create', result.reservation.id);
    send(res, 201, result);
  });
  r.get('/reservations/:id', async (req, res) => {
    const found = await service.get(idParam(req));
    res.set('ETag', `"${found.version}"`).json(found);
  });
  r.put('/reservations/:id', async (req, res) => {
    const v = expectedVersion(req);
    const id = idParam(req);
    const result = await service.update(id, v, parseBody(ReservationFieldsSchema, req));
    trace(res, 'reservation.update', id);
    send(res, 200, result);
  });
  r.delete('/reservations/:id', async (req, res) => {
    const v = expectedVersion(req);
    const id = idParam(req);
    await service.remove(id, v);
    trace(res, 'reservation.delete', id);
    res.status(204).end();
  });
  return r;
}
