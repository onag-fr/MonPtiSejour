/**
 * Anonymisation anticipée (V0.3.6.0, décision D4) : POST /reservations/:id/anonymize, révision de
 * la réservation en If-Match (428, 412), tracée avec le seul identifiant (AB09, ADR-063).
 */
import { type Request, Router } from 'express';
import { expectedVersion } from '../configuration/routes';
import { IdSchema } from '../contracts';
import type { User } from '../identity';
import type { Logger } from '../logger';
import type { Persistence } from '../persistence';
import { HttpProblem } from '../problem';
import type { PrivacyService } from './service';

const idParam = (req: Request) => {
  const id = String(req.params.id);
  if (!IdSchema.safeParse(id).success) throw new HttpProblem(404, 'NOT_FOUND');
  return id;
};

export function privacyRouter(service: PrivacyService, persistence: Persistence, logger: Logger) {
  const r = Router();
  // Stockage pas encore initialisé : 503, comme pour toutes les adresses /reservations (AB12).
  r.use('/reservations', (_req, _res, next) => {
    if (!persistence.isReady()) throw new HttpProblem(503, 'SERVICE_UNAVAILABLE');
    next();
  });
  r.post('/reservations/:id/anonymize', async (req, res) => {
    const v = expectedVersion(req);
    const id = idParam(req);
    const result = await service.anonymizeNow(id, v);
    logger.trace({
      operation: 'reservation.anonymize',
      result: 'success',
      traceId: String(res.locals.traceId),
      userObjectId: (res.locals.user as User).objectId,
      resourceId: id,
    });
    res.set('ETag', `"${result.version}"`).json({ ...result, warnings: [] });
  });
  return r;
}
