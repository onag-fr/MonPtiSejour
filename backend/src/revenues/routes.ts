/**
 * Points d'accès des revenus (V0.3.5.0, AB07, API_SPECIFICATION.md) : GET /revenues/summary,
 * /revenues/monthly, /revenues/details et /revenues/platforms. Lecture seule ; filtres `year`,
 * `platformId` et `mode` validés (400 INVALID_QUERY, sans renvoyer les valeurs reçues).
 */
import { type Request, Router } from 'express';
import { RevenueQuerySchema } from '../contracts';
import type { Persistence } from '../persistence';
import { HttpProblem } from '../problem';
import type { RevenueService } from './service';

function parseQuery(req: Request) {
  const parsed = RevenueQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    const fields = [...new Set(parsed.error.issues.map((i) => i.path.join('.') || '(requête)'))];
    throw new HttpProblem(400, 'INVALID_QUERY', `Paramètres invalides : ${fields.join(', ')}`);
  }
  return parsed.data;
}

export function revenuesRouter(service: RevenueService, persistence: Persistence) {
  const r = Router();
  r.use('/revenues', (_req, _res, next) => {
    if (!persistence.isReady()) throw new HttpProblem(503, 'SERVICE_UNAVAILABLE');
    next();
  });
  r.get('/revenues/summary', async (req, res) => {
    res.json(await service.summary(parseQuery(req)));
  });
  r.get('/revenues/monthly', async (req, res) => {
    res.json(await service.monthly(parseQuery(req)));
  });
  r.get('/revenues/details', async (req, res) => {
    res.json(await service.details(parseQuery(req)));
  });
  r.get('/revenues/platforms', async (req, res) => {
    res.json(await service.platforms(parseQuery(req)));
  });
  return r;
}
