/**
 * Gestion des tâches (V0.9.3.0) : activation et catégories (PUT /settings/tasks, entité
 * TASK_SETTINGS de la partition CONFIGURATION, arbitrage T2), avec le dépôt en mémoire.
 */
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import type { TaskSettings } from '@monptisejour/shared/tasks';
import { createApp } from '../app';
import { loadConfig } from '../config';
import { ProblemSchema } from '../contracts';
import { PRINCIPAL_ID_HEADER, PRINCIPAL_NAME_HEADER } from '../identity';
import { createLogger } from '../logger';
import { createPersistence, type Persistence } from '../persistence';
import { CLIENT_HEADER } from '../security';
import { EntityFormatError, taskSettingsFromEntity, taskSettingsToEntity } from './entities';

const OWNER = '11111111-2222-4333-8444-555555555555';
const ORIGIN = 'https://monptisejour.example';
const read = { [PRINCIPAL_ID_HEADER]: OWNER, [PRINCIPAL_NAME_HEADER]: 'Propriétaire' };
const write = (version?: number) => ({
  ...read,
  origin: ORIGIN,
  [CLIENT_HEADER]: '1',
  ...(version === undefined ? {} : { 'if-match': `"${version}"` }),
});
const settings = (enabled = true): TaskSettings => ({
  enabled,
  categories: [
    { id: 'achats', name: 'Achats' },
    { id: 'entretien', name: 'Entretien et réparations' },
  ],
});

let persistence: Persistence;
let app: ReturnType<typeof createApp>;

beforeEach(async () => {
  persistence = createPersistence({ kind: 'memory' });
  app = createApp({
    config: loadConfig({
      NODE_ENV: 'test',
      AUTH_MODE: 'easyauth',
      ALLOWED_USER_OBJECT_IDS: OWNER,
      PUBLIC_ORIGIN: ORIGIN,
    }),
    logger: createLogger('info', () => undefined),
    persistence,
  });
  await persistence.initialize();
});

const version = async () =>
  (await request(app).get('/api/v1/settings').set(read)).body.version as number;
const save = async (s: unknown) =>
  request(app)
    .put('/api/v1/settings/tasks')
    .set(write(await version()))
    .send(s as object);

describe('paramètres de la gestion des tâches (PUT /settings/tasks)', () => {
  it('désactivée et sans catégorie par défaut, servie par /bootstrap et /settings', async () => {
    const boot = await request(app).get('/api/v1/bootstrap').set(read);
    expect(boot.body.settings.tasks).toEqual({ enabled: false, categories: [] });
    const s = await request(app).get('/api/v1/settings').set(read);
    expect(s.body.settings.tasks).toEqual({ enabled: false, categories: [] });
  });

  it('enregistrée en une transaction (version incrémentée), relue, indépendante de la préparation', async () => {
    const before = await version();
    const saved = await save(settings());
    expect(saved.status).toBe(200);
    expect(saved.headers.etag).toBe(`"${before + 1}"`);
    expect(saved.body.tasks).toEqual(settings());
    const boot = await request(app).get('/api/v1/bootstrap').set(read);
    expect(boot.body.settings.tasks).toEqual(settings());
    expect(boot.body.settings.preparation).toEqual({ enabled: false, categories: [], tasks: [] });
    // Renommage et réorganisation : ordre du tableau conservé.
    const renamed = await save({
      enabled: true,
      categories: [
        { id: 'entretien', name: 'Entretien' },
        { id: 'achats', name: 'Achats' },
      ],
    });
    expect(renamed.body.tasks.categories.map((c: { name: string }) => c.name)).toEqual([
      'Entretien',
      'Achats',
    ]);
  });

  it('If-Match exigé (428), version périmée (412), paramètres invalides (400)', async () => {
    expect(
      (await request(app).put('/api/v1/settings/tasks').set(write()).send(settings())).status,
    ).toBe(428);
    expect(
      (await request(app).put('/api/v1/settings/tasks').set(write(99)).send(settings())).status,
    ).toBe(412);
    const dup = await save({
      enabled: true,
      categories: [
        { id: 'a', name: 'A' },
        { id: 'a', name: 'B' },
      ],
    });
    expect([dup.status, ProblemSchema.parse(dup.body).code]).toEqual([400, 'INVALID_SETTINGS']);
    expect((await save({ ...settings(), couleur: 'rouge' })).status).toBe(400);
    expect((await save({ enabled: true, categories: [{ id: 'a', name: ' ' }] })).status).toBe(400);
  });

  it('PUT /settings refuse le champ des tâches (contrat strict inchangé)', async () => {
    const boot = await request(app).get('/api/v1/bootstrap').set(read);
    const {
      pricing: _p,
      touristTaxRules: _t,
      trackPayments: _tp,
      logoContentType: _l,
      preparation: _pr,
      ...general
    } = boot.body.settings;
    const res = await request(app)
      .put('/api/v1/settings')
      .set(write(await version()))
      .send(general);
    expect(res.status).toBe(400);
  });
});

describe('entité TASK_SETTINGS', () => {
  it('aller-retour exact', () => {
    const e = taskSettingsToEntity(settings(), '2026-12-20T10:00:00.000Z');
    expect(taskSettingsFromEntity(e as Record<string, string | number | boolean>)).toEqual(
      settings(),
    );
  });

  it('entité illisible : erreur plutôt qu’interprétation', () => {
    expect(() => taskSettingsFromEntity({ enabled: true, categoriesJson: '{pas du JSON' })).toThrow(
      EntityFormatError,
    );
    expect(() => taskSettingsFromEntity({ enabled: 'oui', categoriesJson: '[]' })).toThrow(
      EntityFormatError,
    );
    expect(() =>
      taskSettingsFromEntity({ enabled: true, categoriesJson: '[{"id":"a","name":" "}]' }),
    ).toThrow(EntityFormatError);
  });
});
