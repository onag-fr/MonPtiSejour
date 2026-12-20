/**
 * Préparation de l'hébergement (V0.9.2.0) : checklist par défaut (PUT /settings/preparation) et
 * checklists des réservations, avec le dépôt en mémoire (Supertest et service). La concurrence
 * entre processus est vérifiée contre Azurite (npm run concurrency).
 */
import { createHash, randomUUID } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { type ChecklistTemplate, createChecklist } from '@monptisejour/shared/checklist';
import type { Booking } from '@monptisejour/shared/domain';
import { createApp } from '../app';
import { analyzeBackup, buildBackup } from '../backups/document';
import { loadConfig } from '../config';
import { ChecklistResponseSchema, ChecklistViewSchema, ProblemSchema } from '../contracts';
import { PRINCIPAL_ID_HEADER, PRINCIPAL_NAME_HEADER } from '../identity';
import { createLogger } from '../logger';
import { createPersistence, type Persistence } from '../persistence';
import { CLIENT_HEADER } from '../security';
import { fields } from '../testing/reservations';
import { ChecklistService } from './service';
import { CHECKLIST_PREFIX, CorruptChecklistError } from './model';
import { ChecklistGuardError, PlanningRepository } from '../planning/repository';
import { MemoryPartition } from '../storage/memoryPartition';
import { NotInitializedError } from '../configuration/repository';
import { EntityValidationError, StorageConflictError } from '../storage/partitionStore';

const OWNER = '11111111-2222-4333-8444-555555555555';
const ORIGIN = 'https://monptisejour.example';
const ID = '6f1c2a4e-1b2c-4d3e-8f40-123456789abc';
const PAST = '0a1b2c3d-1b2c-4d3e-8f40-123456789abc';
const read = { [PRINCIPAL_ID_HEADER]: OWNER, [PRINCIPAL_NAME_HEADER]: 'Propriétaire' };
const write = (version?: number) => ({
  ...read,
  origin: ORIGIN,
  [CLIENT_HEADER]: '1',
  ...(version === undefined ? {} : { 'if-match': `"${version}"` }),
});
const LABEL = 'Libellé fictif à ne jamais journaliser';

const template = (enabled = true): ChecklistTemplate => ({
  enabled,
  categories: [{ id: 'bath', name: 'Salle de bain et WC' }],
  tasks: [
    { id: 'm1', categoryId: 'bath', label: 'Nettoyer le lavabo' },
    { id: 'm2', categoryId: 'bath', label: 'Nettoyer la douche' },
    { id: 'm3', categoryId: null, label: LABEL },
  ],
});

let persistence: Persistence;
let app: ReturnType<typeof createApp>;
let lines: Record<string, unknown>[];

beforeEach(async () => {
  lines = [];
  persistence = createPersistence({ kind: 'memory' });
  app = createApp({
    config: loadConfig({
      NODE_ENV: 'test',
      AUTH_MODE: 'easyauth',
      ALLOWED_USER_OBJECT_IDS: OWNER,
      PUBLIC_ORIGIN: ORIGIN,
    }),
    logger: createLogger('info', (l) => lines.push(JSON.parse(l))),
    persistence,
  });
  await persistence.initialize();
  await request(app)
    .post('/api/v1/reservations')
    .set(write())
    .send({ id: ID, ...fields() });
});

const version = async () =>
  (await request(app).get('/api/v1/settings').set(read)).body.version as number;
const saveTemplate = async (t: ChecklistTemplate = template()) =>
  request(app)
    .put('/api/v1/settings/preparation')
    .set(write(await version()))
    .send(t);
const base = (id = ID) => `/api/v1/reservations/${id}/checklist`;
const init = (id = ID) => request(app).post(base(id)).set(write());
const problemCode = (res: request.Response) => ProblemSchema.parse(res.body).code;

describe('checklist par défaut (PUT /settings/preparation)', () => {
  it('désactivée et vide par défaut, servie par /bootstrap et /settings', async () => {
    const boot = await request(app).get('/api/v1/bootstrap').set(read);
    expect(boot.body.settings.preparation).toEqual({ enabled: false, categories: [], tasks: [] });
    const settings = await request(app).get('/api/v1/settings').set(read);
    expect(settings.body.settings.preparation.enabled).toBe(false);
  });

  it('enregistrée en une transaction (version incrémentée), relue, sans effet sur SETTINGS', async () => {
    const before = await version();
    const saved = await saveTemplate();
    expect(saved.status).toBe(200);
    expect(saved.headers.etag).toBe(`"${before + 1}"`);
    expect(saved.body.preparation).toEqual(template());
    const boot = await request(app).get('/api/v1/bootstrap').set(read);
    expect(boot.body.settings.preparation).toEqual(template());
    const general = await request(app)
      .put('/api/v1/settings')
      .set(write(before + 1))
      .send({ ...boot.body.settings, logoContentType: undefined, pricing: undefined });
    expect(general.status).toBe(400); // champs de la tarification refusés : contrat inchangé
    const pricing = await request(app).get('/api/v1/settings').set(read);
    expect(pricing.body.settings.preparation).toEqual(template());
  });

  it('If-Match exigé (428), version périmée (412), modèle invalide (400)', async () => {
    const t = template();
    expect(
      (await request(app).put('/api/v1/settings/preparation').set(write()).send(t)).status,
    ).toBe(428);
    expect(
      (await request(app).put('/api/v1/settings/preparation').set(write(99)).send(t)).status,
    ).toBe(412);
    const orphan = template();
    orphan.tasks[0].categoryId = 'inconnue';
    const bad = await saveTemplate(orphan);
    expect([bad.status, problemCode(bad)]).toEqual([400, 'INVALID_SETTINGS']);
    const extra = await request(app)
      .put('/api/v1/settings/preparation')
      .set(write(await version()))
      .send({ ...t, color: 'red' });
    expect(extra.status).toBe(400);
  });
});

describe('checklist d’une réservation', () => {
  it('lecture sans création, initialisation refusée si désactivée', async () => {
    const view = await request(app).get(base()).set(read);
    expect(ChecklistViewSchema.parse(view.body)).toEqual({ initialized: false });
    expect((await persistence.planning.read()).checklists).toEqual([]);
    const refused = await init();
    expect([refused.status, problemCode(refused)]).toEqual([409, 'CHECKLIST_DISABLED']);
    const unknown = await request(app).get(base('inconnue')).set(read);
    expect(unknown.status).toBe(404);
  });

  it('initialisation idempotente : copie du modèle (201), puis la même checklist (200)', async () => {
    await saveTemplate();
    const first = await init();
    expect(first.status).toBe(201);
    const c = ChecklistResponseSchema.parse(first.body).checklist;
    expect(c.reservationId).toBe(ID);
    expect(c.tasks.map((t) => [t.label, t.done, t.custom])).toEqual([
      ['Nettoyer le lavabo', false, false],
      ['Nettoyer la douche', false, false],
      [LABEL, false, false],
    ]);
    expect(c.tasks.every((t) => !['m1', 'm2', 'm3'].includes(t.id))).toBe(true);
    const second = await init();
    expect([second.status, second.body.checklist]).toEqual([200, c]);
    expect((await persistence.planning.read()).checklists).toHaveLength(1);
    // Révision visible de la réservation inchangée : la fiche reste modifiable avec "1".
    const one = await request(app).get(`/api/v1/reservations/${ID}`).set(read);
    expect(one.headers.etag).toBe('"1"');
    const updated = await request(app)
      .put(`/api/v1/reservations/${ID}`)
      .set(write(1))
      .send(fields({ notes: 'modifiée' }));
    expect(updated.status).toBe(200);
    const traced = lines.filter((l) => l.message === 'traceability').map((l) => l.operation);
    expect(traced).toContain('checklist.initialize');
  });

  it('indépendante du modèle après initialisation (exemple du cahier des charges)', async () => {
    await saveTemplate();
    await init();
    const more = template();
    more.tasks.push({ id: 'm4', categoryId: null, label: 'Tâche ajoutée au modèle' });
    await saveTemplate(more);
    const a = await request(app).get(base()).set(read);
    expect(a.body.checklist.tasks).toHaveLength(3);
    await request(app)
      .post('/api/v1/reservations')
      .set(write())
      .send({ id: 'b-1', ...fields({ start: '2027-04-01', end: '2027-04-04' }) });
    expect((await init('b-1')).body.checklist.tasks).toHaveLength(4);
  });

  it('opérations ciblées : cocher, ajouter (nouvel essai sans doublon), modifier, supprimer', async () => {
    await saveTemplate();
    const c = (await init()).body.checklist;
    const [lavabo, douche] = c.tasks;
    const checked = await request(app)
      .patch(`${base()}/tasks/${lavabo.id}`)
      .set(write())
      .send({ done: true });
    expect(checked.status).toBe(200);
    expect(checked.body.checklist.tasks[0]).toMatchObject({ done: true });
    expect(checked.body.checklist.revision).toBe(1);
    const task = {
      id: 'x1',
      label: 'Installer le lit bébé',
      categoryId: null,
      section: 'specific',
    };
    const added = await request(app).post(`${base()}/tasks`).set(write()).send(task);
    const retry = await request(app).post(`${base()}/tasks`).set(write()).send(task);
    expect(added.body.checklist.tasks).toHaveLength(4);
    expect(retry.body.checklist.tasks).toHaveLength(4);
    const moved = await request(app)
      .patch(`${base()}/tasks/${douche.id}`)
      .set(write())
      .send({ beforeTaskId: lavabo.id, label: 'Douche' });
    expect(moved.body.checklist.tasks.slice(0, 2).map((t: { label: string }) => t.label)).toEqual([
      'Douche',
      'Nettoyer le lavabo',
    ]);
    const removed = await request(app).delete(`${base()}/tasks/x1`).set(write());
    const again = await request(app).delete(`${base()}/tasks/x1`).set(write());
    expect([removed.status, again.status, again.body.checklist.tasks.length]).toEqual([
      200, 200, 3,
    ]);
    expect(JSON.stringify(lines)).not.toContain(LABEL);
    expect(JSON.stringify(lines)).not.toContain('lit bébé');
  });

  it('refus : tâche inconnue (404), corps invalide (400), non initialisée (409), anti-CSRF', async () => {
    await saveTemplate();
    const before = await request(app).patch(`${base()}/tasks/x`).set(write()).send({ done: true });
    expect([before.status, problemCode(before)]).toEqual([409, 'CHECKLIST_NOT_INITIALIZED']);
    await init();
    const missing = await request(app).patch(`${base()}/tasks/x`).set(write()).send({ done: true });
    expect([missing.status, problemCode(missing)]).toEqual([404, 'TASK_NOT_FOUND']);
    const invalid = await request(app)
      .post(`${base()}/tasks`)
      .set(write())
      .send({ id: 'y', label: '', categoryId: null, section: 'specific' });
    expect(invalid.status).toBe(400);
    const badSection = await request(app)
      .post(`${base()}/tasks`)
      .set(write())
      .send({ id: 'y', label: 'ok', categoryId: 'inconnue', section: 'specific' });
    expect([badSection.status, problemCode(badSection)]).toEqual([400, 'INVALID_TASK']);
    const csrf = await request(app).patch(`${base()}/tasks/x`).set(read).send({ done: true });
    expect(csrf.status).toBe(403);
    const badId = await request(app)
      .get(base('a'.repeat(80)))
      .set(read);
    expect(badId.status).toBe(404);
  });

  it('séjour terminé : aucune initialisation, consultation seule (409 STAY_ENDED)', async () => {
    await saveTemplate();
    await request(app)
      .post('/api/v1/reservations')
      .set(write())
      .send({ id: PAST, ...fields({ start: '2026-01-05', end: '2026-01-08' }) });
    const refused = await init(PAST);
    expect([refused.status, problemCode(refused)]).toEqual([409, 'STAY_ENDED']);
    expect((await request(app).get(base(PAST)).set(read)).body).toEqual({ initialized: false });
  });

  it('suppression de la réservation : checklist supprimée, aucun orphelin', async () => {
    await saveTemplate();
    const c = (await init()).body.checklist;
    await request(app).patch(`${base()}/tasks/${c.tasks[0].id}`).set(write()).send({ done: true });
    const deleted = await request(app).delete(`/api/v1/reservations/${ID}`).set(write(1));
    expect(deleted.status).toBe(204);
    expect((await persistence.planning.read()).checklists).toEqual([]);
  });

  it('anonymisation : checklist supprimée (P11)', async () => {
    await saveTemplate();
    await init();
    const res = await request(app).post(`/api/v1/reservations/${ID}/anonymize`).set(write(1));
    expect(res.status).toBe(200);
    expect((await persistence.planning.read()).checklists).toEqual([]);
  });

  it('maintenance : écritures refusées (503)', async () => {
    await saveTemplate();
    await init();
    const s = await persistence.configuration.read();
    await persistence.configuration.writeSystem(
      { ...s.system, maintenance: { reason: 'restore', since: 'now' }, updatedAt: 'now' },
      s,
    );
    const res = await request(app).post(`${base()}/tasks`).set(write()).send({
      id: 'z',
      label: 'ok',
      categoryId: null,
      section: 'specific',
    });
    expect([res.status, problemCode(res)]).toEqual([503, 'MAINTENANCE']);
  });
});

describe('concurrence (deux services, même stockage)', () => {
  const services = () =>
    [1, 2].map(
      () =>
        new ChecklistService({
          planning: persistence.planning,
          configuration: persistence.configuration,
        }),
    );

  it('initialisations simultanées : une seule checklist', async () => {
    await saveTemplate();
    const [a, b] = services();
    const [x, y] = await Promise.all([a.initialize(ID), b.initialize(ID)]);
    expect([x.created, y.created].sort()).toEqual([false, true]);
    expect(x.checklist).toEqual(y.checklist);
    expect((await persistence.planning.read()).checklists).toHaveLength(1);
  });

  it('tâches différentes cochées en même temps : aucune perte', async () => {
    await saveTemplate();
    const [a, b] = services();
    const c = (await a.initialize(ID)).checklist;
    await Promise.all(
      c.tasks.map((t, i) =>
        (i % 2 ? a : b).operate(ID, { type: 'update', taskId: t.id, done: true }),
      ),
    );
    const stored = await persistence.planning.getChecklist(ID);
    expect(stored?.checklist.tasks.every((t) => t.done)).toBe(true);
    expect(stored?.checklist.revision).toBe(3);
  });
});

describe('sauvegarde et restauration (format 8)', () => {
  it('checklists dans le fichier, analysées, restaurées par replaceAll', async () => {
    await saveTemplate();
    await init();
    const config = await persistence.configuration.read();
    const planning = await persistence.planning.read();
    const raw = buildBackup(config, planning, null, {
      kind: 'manual',
      productVersion: '0.9.2.0',
      createdAt: '2026-12-20T10:00:00.000Z',
    });
    const parsed = JSON.parse(raw);
    expect(parsed.schemaVersion).toBe(9);
    expect(parsed.checklists).toHaveLength(1);
    expect(parsed.settings.preparation).toEqual(template());
    const analysis = analyzeBackup(raw);
    expect(analysis.valid).toBe(true);
    expect(analysis.content?.data.checklists).toEqual(planning.checklists.map((c) => c.checklist));
    const orphan = JSON.stringify({
      ...parsed,
      checklists: [{ ...parsed.checklists[0], reservationId: 'absente' }],
    });
    expect(analyzeBackup(orphan).errors.join(' ')).toMatch(/réservation absente/);
    // Restauration d'un état sans checklist : supprimée.
    await persistence.planning.replaceAll(
      planning.reservations.map((r) => ({ ...r, revision: r.revision + 1 })),
      '2026-12-20T11:00:00.000Z',
      [],
    );
    expect((await persistence.planning.read()).checklists).toEqual([]);
    await persistence.planning.replaceAll(
      planning.reservations,
      '2026-12-20T12:00:00.000Z',
      planning.checklists.map((c) => c.checklist),
    );
    expect((await persistence.planning.read()).checklists).toHaveLength(1);
  });

  it('import complet sous maintenance : checklists restaurées et vérifiées', async () => {
    await saveTemplate();
    const created = (await init()).body.checklist;
    const raw = buildBackup(
      await persistence.configuration.read(),
      await persistence.planning.read(),
      null,
      { kind: 'manual', productVersion: '0.9.2.0', createdAt: '2026-12-20T10:00:00.000Z' },
    );
    await request(app).delete(`${base()}/tasks/${created.tasks[0].id}`).set(write());
    const res = await request(app)
      .post('/api/v1/backups/import')
      .set({
        ...write(),
        'content-type': 'application/json',
        'x-backup-sha256': createHash('sha256').update(raw).digest('hex'),
        'x-accept-warnings': 'true',
      })
      .send(raw);
    expect(res.status).toBe(200);
    const restored = await persistence.planning.getChecklist(ID);
    expect(restored?.checklist).toEqual(created);
    expect((await persistence.configuration.read()).preparation).toEqual(template());
  });
});

describe('dépôt : création gardée de la checklist', () => {
  const store = () => new MemoryPartition('PLANNING');
  const sample = (reservationId: string) =>
    createChecklist(template(), reservationId, '2026-12-20T08:00:00.000Z', () => randomUUID());
  const withReservation = async () => {
    const s = store();
    const repo = new PlanningRepository(s);
    await repo.initialize('2026-12-20T08:00:00.000Z');
    const snapshot = await repo.read();
    const booking = { id: ID, ...fields() } as Booking;
    await repo.commit({
      base: snapshot,
      put: { record: { booking, revision: 1, createdAt: 'x', updatedAt: 'x' } },
      updatedAt: 'x',
    });
    return { s, repo };
  };

  it('réservation absente, checklist existante, réservation modifiée entre-temps', async () => {
    const { s, repo } = await withReservation();
    await expect(repo.createChecklist(sample('absente'))).rejects.toEqual(
      new ChecklistGuardError('reservation-missing'),
    );
    expect(await repo.getChecklist(ID)).toBeNull();
    await repo.createChecklist(sample(ID));
    await expect(repo.createChecklist(sample(ID))).rejects.toMatchObject({ reason: 'exists' });
    const { repo: other, s: s2 } = await withReservation();
    const get = s2.get.bind(s2);
    s2.get = async (key) => {
      const e = await get(key);
      return e && { ...e, etag: 'périmé' };
    };
    await expect(other.createChecklist(sample(ID))).rejects.toMatchObject({
      reason: 'reservation-changed',
    });
    expect(s).toBeDefined();
  });

  it('entité illisible : jamais ignorée', async () => {
    const { s, repo } = await withReservation();
    await s.transact([
      {
        kind: 'create',
        rowKey: CHECKLIST_PREFIX + ID,
        properties: { categoriesJson: '{', tasksJson: '[]', revision: 0 },
      },
    ]);
    await expect(repo.read()).rejects.toBeInstanceOf(CorruptChecklistError);
    await s.transact([
      {
        kind: 'replace',
        rowKey: CHECKLIST_PREFIX + ID,
        properties: { categoriesJson: '[]', tasksJson: '[]', revision: -1 },
      },
    ]);
    await expect(repo.getChecklist(ID)).rejects.toBeInstanceOf(CorruptChecklistError);
  });
});

describe('service : erreurs du stockage', () => {
  const booking = { id: ID, ...fields() } as Booking;
  const enabled = { preparation: template(), system: { maintenance: null } };
  const checklist = createChecklist(template(), ID, '2026-12-20T08:00:00.000Z', () => randomUUID());
  const make = (planning: object, configuration: object = { read: async () => enabled }) =>
    new ChecklistService({
      planning: planning as unknown as PlanningRepository,
      configuration: configuration as unknown as Persistence['configuration'],
    });
  const notInit = async () => {
    throw new NotInitializedError();
  };
  const code = (p: Promise<unknown>) =>
    p.then(
      () => 'ok',
      (e: { status: number; code: string }) => `${e.status} ${e.code}`,
    );

  it('stockage non initialisé : 503', async () => {
    const s = make({ read: notInit, getChecklist: async () => null }, { read: notInit });
    expect(await code(s.get(ID))).toBe('503 SERVICE_UNAVAILABLE');
    expect(await code(s.initialize(ID))).toBe('503 SERVICE_UNAVAILABLE');
  });

  it('conflits répétés, entité trop volumineuse, checklist disparue, limite', async () => {
    const planning = {
      read: async () => ({ reservations: [{ booking }], checklists: [] }),
      getChecklist: async () => null as unknown,
      createChecklist: async () => {
        throw new ChecklistGuardError('reservation-changed');
      },
      replaceChecklist: async () => {
        throw new StorageConflictError('precondition');
      },
    };
    expect(await code(make(planning).initialize(ID))).toBe('409 CONCURRENT_MODIFICATION');
    planning.createChecklist = async () => {
      throw new ChecklistGuardError('reservation-missing');
    };
    expect(await code(make(planning).initialize(ID))).toBe('404 NOT_FOUND');
    planning.createChecklist = async () => {
      throw new Error('stockage');
    };
    expect(await code(make(planning).initialize(ID))).toBe('undefined undefined');
    planning.getChecklist = async () => ({ checklist, etag: 'e' });
    const op = { type: 'update' as const, taskId: checklist.tasks[0].id, done: true };
    expect(await code(make(planning).operate(ID, op))).toBe('409 CONCURRENT_MODIFICATION');
    planning.replaceChecklist = async () => {
      throw new StorageConflictError('not-found');
    };
    expect(await code(make(planning).operate(ID, op))).toBe('404 NOT_FOUND');
    planning.replaceChecklist = async () => {
      throw new EntityValidationError(['trop grande']);
    };
    expect(await code(make(planning).operate(ID, op))).toBe('409 LIMIT_REACHED');
    planning.replaceChecklist = async () => {
      throw new Error('stockage');
    };
    expect(await code(make(planning).operate(ID, op))).toBe('undefined undefined');
    const full = {
      ...checklist,
      tasks: Array.from({ length: 100 }, (_, i) => ({ ...checklist.tasks[0], id: 't' + i })),
    };
    planning.getChecklist = async () => ({ checklist: full, etag: 'e' });
    const add = {
      type: 'add' as const,
      task: { id: 'n', label: 'ok', categoryId: null, section: 'specific' as const },
    };
    expect(await code(make(planning).operate(ID, add))).toBe('409 LIMIT_REACHED');
  });

  it('identifiant de tâche invalide : 404', async () => {
    await saveTemplate();
    await init();
    const res = await request(app)
      .delete(`${base()}/tasks/${'t'.repeat(80)}`)
      .set(write());
    expect([res.status, problemCode(res)]).toEqual([404, 'TASK_NOT_FOUND']);
  });
});
