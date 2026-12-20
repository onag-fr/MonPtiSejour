/**
 * Points d'accès de la configuration (V0.3.3.0, API_SPECIFICATION.md) : /bootstrap, /settings,
 * /settings/pricing, /platforms, /options. La version de configuration est l'ETag `"<n>"`
 * (décision D3) ; toute modification exige If-Match (428 sinon, 412 si périmée, pas de joker).
 * Les corps sont validés structurellement par Zod ; une erreur ne renvoie jamais les valeurs reçues.
 */
import express, { type Request, type Response, Router } from 'express';
import type { z } from 'zod';
import {
  GeneralSettingsSchema,
  IdSchema,
  LOGO_MAX_BYTES,
  LOGO_TYPES,
  OptionCreateSchema,
  OptionUpdateSchema,
  PlatformCreateSchema,
  PlatformUpdateSchema,
  PricingUpdateSchema,
  ChecklistTemplateSchema,
  TaskSettingsSchema,
} from '../contracts';
import type { User } from '../identity';
import type { Persistence } from '../persistence';
import { HttpProblem } from '../problem';
import type { ConfigurationService } from './service';

const ETAG = /^"(\d{1,15})"$/;

/** Version attendue lue dans If-Match. */
export function expectedVersion(req: Request): number {
  const header = req.get('if-match');
  if (header === undefined) throw new HttpProblem(428, 'PRECONDITION_REQUIRED');
  const match = ETAG.exec(header.trim());
  if (!match) throw new HttpProblem(400, 'INVALID_IF_MATCH');
  return Number(match[1]);
}

/** Corps validé ; en cas d'erreur, seuls les chemins des champs sont indiqués. */
export function parseBody<S extends z.ZodType>(schema: S, req: Request): z.infer<S> {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    const fields = [...new Set(parsed.error.issues.map((i) => i.path.join('.') || '(corps)'))];
    throw new HttpProblem(400, 'VALIDATION_ERROR', `Champs invalides : ${fields.join(', ')}`);
  }
  return parsed.data;
}

const idParam = (req: Request) => {
  const id = String(req.params.id);
  if (!IdSchema.safeParse(id).success) throw new HttpProblem(404, 'NOT_FOUND');
  return id;
};

const withVersion = (res: Response, status: number, body: { version: number }) =>
  res.status(status).set('ETag', `"${body.version}"`).json(body);

export function configurationRouter(service: ConfigurationService, persistence: Persistence) {
  const r = Router();
  // Stockage pas encore initialisé : indisponible, sans détail (AB12).
  r.use(['/bootstrap', '/settings', '/platforms', '/options', '/assets'], (_req, _res, next) => {
    if (!persistence.isReady()) throw new HttpProblem(503, 'SERVICE_UNAVAILABLE');
    next();
  });

  r.get('/bootstrap', async (_req, res) => {
    withVersion(res, 200, await service.bootstrap(res.locals.user as User));
  });
  r.get('/settings', async (_req, res) => {
    withVersion(res, 200, await service.settings());
  });
  r.put('/settings', async (req, res) => {
    const v = expectedVersion(req);
    withVersion(res, 200, await service.updateSettings(v, parseBody(GeneralSettingsSchema, req)));
  });
  r.put('/settings/pricing', async (req, res) => {
    const v = expectedVersion(req);
    withVersion(res, 200, await service.updatePricing(v, parseBody(PricingUpdateSchema, req)));
  });
  r.put('/settings/preparation', async (req, res) => {
    const v = expectedVersion(req);
    const body = parseBody(ChecklistTemplateSchema, req);
    withVersion(res, 200, await service.updatePreparation(v, body));
  });
  r.put('/settings/tasks', async (req, res) => {
    const v = expectedVersion(req);
    const body = parseBody(TaskSettingsSchema, req);
    withVersion(res, 200, await service.updateTasks(v, body));
  });

  r.post('/platforms', async (req, res) => {
    const v = expectedVersion(req);
    withVersion(res, 201, await service.createPlatform(v, parseBody(PlatformCreateSchema, req)));
  });
  r.put('/platforms/:id', async (req, res) => {
    const v = expectedVersion(req);
    const id = idParam(req);
    withVersion(
      res,
      200,
      await service.updatePlatform(v, id, parseBody(PlatformUpdateSchema, req)),
    );
  });
  r.delete('/platforms/:id', async (req, res) => {
    const v = expectedVersion(req);
    const { version } = await service.deletePlatform(v, idParam(req));
    res.status(204).set('ETag', `"${version}"`).end();
  });

  r.post('/options', async (req, res) => {
    const v = expectedVersion(req);
    withVersion(res, 201, await service.createOption(v, parseBody(OptionCreateSchema, req)));
  });
  r.put('/options/:id', async (req, res) => {
    const v = expectedVersion(req);
    const id = idParam(req);
    withVersion(res, 200, await service.updateOption(v, id, parseBody(OptionUpdateSchema, req)));
  });
  r.delete('/options/:id', async (req, res) => {
    const v = expectedVersion(req);
    const { version } = await service.deleteOption(v, idParam(req));
    res.status(204).set('ETag', `"${version}"`).end();
  });

  // Logo (V0.3.5.0) : image binaire, version de configuration en If-Match pour la modifier.
  r.get('/assets/logo', async (_req, res) => {
    const logo = await service.logo();
    res.type(logo.contentType).send(logo.data);
  });
  r.put(
    '/assets/logo',
    express.raw({ type: () => true, limit: LOGO_MAX_BYTES }),
    async (req, res) => {
      const v = expectedVersion(req);
      const type = req.get('content-type')?.split(';')[0].trim().toLowerCase();
      const data = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (!type || !(LOGO_TYPES as readonly string[]).includes(type))
        throw new HttpProblem(400, 'INVALID_IMAGE', 'Image PNG, JPEG ou WebP attendue.');
      withVersion(res, 200, await service.updateLogo(v, data, type));
    },
  );
  r.delete('/assets/logo', async (req, res) => {
    const v = expectedVersion(req);
    withVersion(res, 200, await service.deleteLogo(v));
  });
  return r;
}
