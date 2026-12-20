/**
 * Gestion des tâches de l'hébergement (V0.9.3.0, ANALYSE_0.9.3.0.md, ADR-071) : points d'accès,
 * idempotence, If-Match, maintenance, catégories supprimées, empreinte de /bootstrap, traçabilité,
 * concurrence entre deux services, sauvegarde et restauration, avec le dépôt en mémoire. La
 * concurrence entre deux processus est vérifiée contre Azurite (npm run concurrency).
 */
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { LIMITS } from '@monptisejour/shared/limits';
import { type Task, type TaskSettings, tasksSignature } from '@monptisejour/shared/tasks';
import { backupService, createApp, restoreService } from '../app';
import { analyzeBackup, buildBackup, tasksRemovedWarning } from '../backups/document';
import { loadConfig } from '../config';
import { NotInitializedError } from '../configuration/repository';
import { ProblemSchema, TaskResponseSchema, TasksResponseSchema } from '../contracts';
import { PRINCIPAL_ID_HEADER, PRINCIPAL_NAME_HEADER } from '../identity';
import { createLogger } from '../logger';
import { createPersistence, type Persistence } from '../persistence';
import type { HttpProblem } from '../problem';
import { CLIENT_HEADER } from '../security';
import { MemoryPartition } from '../storage/memoryPartition';
import { EntityValidationError, StorageConflictError } from '../storage/partitionStore';
import { CorruptTaskError, TASK_PREFIX, taskFromEntity, taskToEntity } from './model';
import { TaskRepository } from './repository';
import { MAX_TASK_ATTEMPTS, TaskService } from './service';

const OWNER = '11111111-2222-4333-8444-555555555555';
const ORIGIN = 'https://monptisejour.example';
const read = { [PRINCIPAL_ID_HEADER]: OWNER, [PRINCIPAL_NAME_HEADER]: 'Propriétaire' };
const write = (version?: number) => ({
  ...read,
  origin: ORIGIN,
  [CLIENT_HEADER]: '1',
  ...(version === undefined ? {} : { 'if-match': `"${version}"` }),
});
const TITLE = 'Intitulé fictif à ne jamais journaliser';
const ID1 = '6f1c2a4e-1b2c-4d3e-8f40-123456789ab1';
const ID2 = '6f1c2a4e-1b2c-4d3e-8f40-123456789ab2';
const settings = (enabled = true): TaskSettings => ({
  enabled,
  categories: [
    { id: 'achats', name: 'Achats' },
    { id: 'entretien', name: 'Entretien et réparations' },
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
});

const version = async () =>
  (await request(app).get('/api/v1/settings').set(read)).body.version as number;
const configure = async (s: TaskSettings = settings()) =>
  request(app)
    .put('/api/v1/settings/tasks')
    .set(write(await version()))
    .send(s);
const create = (body: Record<string, unknown>) =>
  request(app).post('/api/v1/tasks').set(write()).send(body);
const code = (res: request.Response) => ProblemSchema.parse(res.body).code;
const list = async () =>
  TasksResponseSchema.parse((await request(app).get('/api/v1/tasks').set(read)).body).tasks;

describe('gestion désactivée (par défaut)', () => {
  it('lecture permise, écritures refusées (TASKS_DISABLED), empreinte absente', async () => {
    expect(await list()).toEqual([]);
    const res = await create({ id: ID1, title: 'Acheter' });
    expect([res.status, code(res)]).toEqual([409, 'TASKS_DISABLED']);
    const boot = await request(app).get('/api/v1/bootstrap').set(read);
    expect(boot.body.tasksSignature).toBeNull();
  });
});

describe('cycle de vie d’une tâche', () => {
  beforeEach(async () => {
    expect((await configure()).status).toBe(200);
  });

  it('création avec le seul intitulé : 201, ETag, dates posées par le serveur', async () => {
    const res = await create({ id: ID1, title: '  Acheter un thermomètre  ' });
    expect(res.status).toBe(201);
    expect(res.headers.etag).toBe('"1"');
    const { task } = TaskResponseSchema.parse(res.body);
    expect(task).toMatchObject({
      id: ID1,
      title: 'Acheter un thermomètre',
      description: null,
      categoryId: null,
      done: false,
      completedAt: null,
      revision: 1,
    });
    expect(task.createdAt).toBe(task.updatedAt);
    expect(Object.keys(task)).not.toContain('priority');
    const one = await request(app).get(`/api/v1/tasks/${ID1}`).set(read);
    expect([one.status, one.headers.etag]).toEqual([200, '"1"']);
    expect((await request(app).get(`/api/v1/tasks/${ID2}`).set(read)).status).toBe(404);
    expect((await request(app).get('/api/v1/tasks/a%2Fb').set(read)).status).toBe(404);
  });

  it('création renvoyée : aucun doublon (200) ; autre contenu : ID_CONFLICT', async () => {
    const body = { id: ID1, title: 'Acheter', categoryId: 'achats', description: 'Wi-Fi' };
    expect((await create(body)).status).toBe(201);
    const again = await create(body);
    expect([again.status, again.headers.etag]).toEqual([200, '"1"']);
    expect(await list()).toHaveLength(1);
    const other = await create({ ...body, title: 'Autre chose' });
    expect([other.status, code(other)]).toEqual([409, 'ID_CONFLICT']);
  });

  it('saisie refusée : intitulé blanc, champ inconnu, catégorie supprimée', async () => {
    const blank = await create({ id: ID1, title: '   ' });
    expect([blank.status, code(blank)]).toEqual([400, 'INVALID_TASK']);
    const extra = await create({ id: ID1, title: 'A', priority: 'haute' });
    expect([extra.status, code(extra)]).toEqual([400, 'VALIDATION_ERROR']);
    const long = await create({ id: ID1, title: 'x'.repeat(LIMITS.taskTitle + 1) });
    expect(long.status).toBe(400);
    const unknown = await create({ id: ID1, title: 'A', categoryId: 'inconnue' });
    expect([unknown.status, code(unknown)]).toEqual([409, 'UNKNOWN_CATEGORY']);
  });

  it('réalisation et réouverture idempotentes, sans If-Match', async () => {
    await create({ id: ID1, title: 'Acheter' });
    const done = await request(app).post(`/api/v1/tasks/${ID1}/complete`).set(write());
    expect(done.status).toBe(200);
    const t1 = TaskResponseSchema.parse(done.body).task;
    expect(t1).toMatchObject({ done: true, revision: 2 });
    expect(t1.completedAt).toBe(t1.updatedAt);
    const again = await request(app).post(`/api/v1/tasks/${ID1}/complete`).set(write());
    expect(TaskResponseSchema.parse(again.body).task).toEqual(t1);
    const reopened = await request(app).post(`/api/v1/tasks/${ID1}/reopen`).set(write());
    expect(TaskResponseSchema.parse(reopened.body).task).toMatchObject({
      done: false,
      completedAt: null,
      revision: 3,
    });
    expect(await list()).toHaveLength(1); // la réouverture ne crée pas de tâche
    expect((await request(app).post(`/api/v1/tasks/${ID2}/complete`).set(write())).status).toBe(
      404,
    );
  });

  it('fiche avec If-Match : 428, 412, état compris, champs absents inchangés', async () => {
    await create({ id: ID1, title: 'Acheter', description: 'Garder' });
    const path = `/api/v1/tasks/${ID1}`;
    expect((await request(app).patch(path).set(write()).send({ title: 'B' })).status).toBe(428);
    expect((await request(app).patch(path).set(write(9)).send({ title: 'B' })).status).toBe(412);
    const edited = await request(app)
      .patch(path)
      .set(write(1))
      .send({ title: 'Acheter un thermomètre', categoryId: 'achats', done: true });
    expect([edited.status, edited.headers.etag]).toEqual([200, '"2"']);
    const t = TaskResponseSchema.parse(edited.body).task;
    expect(t).toMatchObject({ categoryId: 'achats', description: 'Garder', done: true });
    expect(t.completedAt).not.toBeNull();
    const cleared = await request(app).patch(path).set(write(2)).send({ description: null });
    expect(TaskResponseSchema.parse(cleared.body).task.description).toBeNull();
    const bad = await request(app).patch(path).set(write(3)).send({ categoryId: 'inconnue' });
    expect([bad.status, code(bad)]).toEqual([409, 'UNKNOWN_CATEGORY']);
    const blank = await request(app).patch(path).set(write(3)).send({ title: ' ' });
    expect(code(blank)).toBe('INVALID_TASK');
    const missing = await request(app)
      .patch(`/api/v1/tasks/${ID2}`)
      .set(write(1))
      .send({ title: 'B' });
    expect(missing.status).toBe(404);
  });

  it('suppression définitive avec If-Match, y compris terminée', async () => {
    await create({ id: ID1, title: 'Acheter' });
    await request(app).post(`/api/v1/tasks/${ID1}/complete`).set(write());
    const path = `/api/v1/tasks/${ID1}`;
    expect((await request(app).delete(path).set(write())).status).toBe(428);
    expect((await request(app).delete(path).set(write(1))).status).toBe(412);
    expect((await request(app).delete(path).set(write(2))).status).toBe(204);
    expect((await request(app).delete(path).set(write(2))).status).toBe(404);
    expect(await list()).toEqual([]);
  });

  it('catégorie supprimée : « Sans catégorie », réécrite à la prochaine modification', async () => {
    await create({ id: ID1, title: 'Acheter', categoryId: 'achats' });
    await configure({ enabled: true, categories: [{ id: 'entretien', name: 'Entretien' }] });
    expect((await list())[0].categoryId).toBeNull();
    const stored = await persistence.tasks.get(ID1);
    expect(stored?.task.categoryId).toBe('achats'); // aucune écriture à la suppression (T3)
    await request(app).post(`/api/v1/tasks/${ID1}/complete`).set(write());
    expect((await persistence.tasks.get(ID1))?.task.categoryId).toBeNull();
  });

  it('maintenance : écritures refusées (503)', async () => {
    await create({ id: ID1, title: 'Acheter' });
    const s = await persistence.configuration.read();
    await persistence.configuration.writeSystem(
      { ...s.system, maintenance: { reason: 'restore', since: s.system.updatedAt } },
      s,
    );
    const res = await request(app).post(`/api/v1/tasks/${ID1}/complete`).set(write());
    expect([res.status, code(res)]).toEqual([503, 'MAINTENANCE']);
  });

  it('empreinte de /bootstrap : égale à celle de la liste, change à chaque écriture', async () => {
    const boot = async () => (await request(app).get('/api/v1/bootstrap').set(read)).body;
    expect((await boot()).tasksSignature).toEqual(tasksSignature([]));
    await create({ id: ID1, title: 'Acheter' });
    const a = (await boot()).tasksSignature;
    expect(a).toEqual(tasksSignature(await list()));
    expect(a).toMatchObject({ open: 1, total: 1 });
    await request(app).post(`/api/v1/tasks/${ID1}/complete`).set(write());
    const b = (await boot()).tasksSignature;
    expect(b).toMatchObject({ open: 0, total: 1 });
    expect(b.hash).not.toBe(a.hash);
    expect(b).toEqual(tasksSignature(await list()));
  });

  it('traçabilité : identifiants seuls, jamais l’intitulé ni la description', async () => {
    await create({ id: ID1, title: TITLE, description: TITLE });
    await request(app).post(`/api/v1/tasks/${ID1}/complete`).set(write());
    const ops = lines.filter((l) => String(l.operation ?? '').startsWith('task.'));
    expect(ops.map((l) => l.operation)).toEqual(['task.create', 'task.complete']);
    expect(ops.every((l) => l.resourceId === ID1)).toBe(true);
    expect(JSON.stringify(lines)).not.toContain(TITLE);
  });
});

describe('concurrence (deux services, même stockage)', () => {
  it('tâches différentes cochées en même temps : aucune perte ; même tâche : une seule date', async () => {
    await configure();
    for (const id of [ID1, ID2]) await create({ id, title: 'Tâche ' + id });
    const service = () =>
      new TaskService({ tasks: persistence.tasks, configuration: persistence.configuration });
    const [a, b] = [service(), service()];
    await Promise.all([a.setDone(ID1, true), b.setDone(ID2, true)]);
    expect((await list()).every((t) => t.done)).toBe(true);
    await a.setDone(ID1, false);
    const [x, y] = await Promise.all([a.setDone(ID1, true), b.setDone(ID1, true)]);
    expect(x.completedAt).toBe(y.completedAt);
  });
});

describe('sauvegarde et restauration (format 9)', () => {
  it('tâches sauvegardées, comptées, restaurées ; avertissement explicite sans tâche', async () => {
    await configure();
    await create({ id: ID1, title: 'Acheter', categoryId: 'achats' });
    const logger = createLogger('info', () => undefined);
    const backups = backupService(persistence, logger);
    const saved = await backups.manual();
    const raw = await backups.content(saved.id);
    const parsed = JSON.parse(raw);
    expect(parsed.schemaVersion).toBe(9);
    expect(parsed.settings.tasks).toEqual(settings());
    expect(parsed.tasks.map((t: Task) => t.id)).toEqual([ID1]);
    expect(analyzeBackup(raw).summary?.tasks).toBe(1);
    // Tâche ajoutée après la sauvegarde : supprimée par la restauration.
    await create({ id: ID2, title: 'Ajoutée ensuite' });
    const analysis = await backups.analyzeStored(saved.id);
    expect(analysis.warnings).toEqual([]);
    const restore = restoreService(persistence, backups, logger);
    await restore.restoreStored(saved.id, { sha256: saved.sha256, acceptWarnings: false });
    expect((await list()).map((t) => t.id)).toEqual([ID1]);
    // Fichier sans tâche (format antérieur) : suppression annoncée avant toute confirmation.
    const legacy = JSON.stringify({
      ...parsed,
      schemaVersion: 8,
      tasks: undefined,
      server: undefined,
    });
    const before = await backups.analyze(legacy);
    expect(before.warnings[0]).toBe(tasksRemovedWarning(1));
    await expect(
      restore.importFile(legacy, { sha256: before.sha256, acceptWarnings: false }),
    ).rejects.toMatchObject({
      status: 409,
      code: 'CONFIRMATION_REQUIRED',
    } satisfies Partial<HttpProblem>);
    await restore.importFile(legacy, { sha256: before.sha256, acceptWarnings: true });
    expect(await list()).toEqual([]);
    expect(tasksRemovedWarning(3)).toMatch(/les 3 tâches actuelles seront supprimées/);
  });

  it('tâche d’une catégorie supprimée ramenée à « Sans catégorie » dans le fichier', async () => {
    await configure();
    await create({ id: ID1, title: 'Acheter', categoryId: 'achats' });
    const state = await backupService(
      persistence,
      createLogger('info', () => undefined),
    ).consistentState();
    const s = { ...state.config, tasks: { enabled: true, categories: [] } };
    const raw = buildBackup(
      s,
      state.planning,
      null,
      {
        kind: 'manual',
        productVersion: 'test',
        createdAt: '2026-12-20T10:00:00.000Z',
      },
      state.tasks,
    );
    expect(JSON.parse(raw).tasks[0].categoryId).toBeNull();
  });
});

describe('analyse d’un fichier contenant des tâches', () => {
  it('identifiant incompatible avec le stockage : fichier refusé avec la cause', async () => {
    await configure();
    await create({ id: ID1, title: 'Acheter' });
    const backups = backupService(
      persistence,
      createLogger('info', () => undefined),
    );
    const parsed = JSON.parse(await backups.content((await backups.manual()).id));
    parsed.tasks[0].id = 'a/b';
    const analysis = analyzeBackup(JSON.stringify(parsed));
    expect(analysis.valid).toBe(false);
    expect(analysis.errors).toEqual([
      'Tâche n° 1 : identifiant ou contenu incompatible avec le stockage du serveur.',
    ]);
  });
});

describe('modèle et dépôt', () => {
  it('aller-retour exact ; entité illisible refusée', () => {
    const t: Task = {
      id: ID1,
      categoryId: null,
      title: 'A',
      description: null,
      done: false,
      createdAt: '2026-12-20T10:00:00.000Z',
      updatedAt: '2026-12-20T10:00:00.000Z',
      completedAt: null,
      revision: 1,
    };
    const e = taskToEntity(t) as Record<string, string | number | boolean>;
    expect(e.categoryId).toBeUndefined();
    expect(taskFromEntity(TASK_PREFIX + ID1, e, 'etag').task).toEqual(t);
    expect(() => taskFromEntity(TASK_PREFIX + ID1, { ...e, title: '' }, 'etag')).toThrow(
      CorruptTaskError,
    );
  });

  it('empreinte illisible refusée ; remplacement complet idempotent', async () => {
    const store = new MemoryPartition('TASKS');
    const repo = new TaskRepository(store);
    await repo.initialize();
    await store.transact([
      { kind: 'create', rowKey: TASK_PREFIX + 'x', properties: { done: 'oui' } },
    ]);
    await expect(repo.signature()).rejects.toThrow(CorruptTaskError);
    const clean = new TaskRepository(new MemoryPartition('TASKS'));
    await clean.replaceAll([]);
    expect(await clean.list()).toEqual([]);
  });

  it('limite de 1 000 tâches', async () => {
    await configure();
    const many: Task[] = Array.from({ length: LIMITS.tasks }, (_, i) => ({
      id: 'l' + i,
      categoryId: null,
      title: 'T' + i,
      description: null,
      done: true,
      createdAt: '2026-12-20T10:00:00.000Z',
      updatedAt: '2026-12-20T10:00:00.000Z',
      completedAt: '2026-12-20T10:00:00.000Z',
      revision: 1,
    }));
    await persistence.tasks.replaceAll(many);
    const res = await create({ id: ID1, title: 'Une de trop' });
    expect([res.status, code(res)]).toEqual([409, 'LIMIT_REACHED']);
  });
});

describe('service : erreurs du stockage', () => {
  const task: Task = {
    id: ID1,
    categoryId: null,
    title: 'A',
    description: null,
    done: false,
    createdAt: '2026-12-20T10:00:00.000Z',
    updatedAt: '2026-12-20T10:00:00.000Z',
    completedAt: null,
    revision: 1,
  };
  const configuration = (enabled = true) =>
    ({
      read: async () => ({ tasks: settings(enabled), system: { maintenance: null } }),
    }) as never;
  const repo = (over: Record<string, unknown>) =>
    ({
      get: async () => ({ task, etag: 'e' }),
      list: async () => [],
      replace: async () => undefined,
      create: async () => undefined,
      delete: async () => undefined,
      ...over,
    }) as unknown as TaskRepository;
  const fail = (reason: 'precondition' | 'not-found' | 'exists') => async () => {
    throw new StorageConflictError(reason);
  };
  const expectProblem = async (p: Promise<unknown>, status: number, c: string) =>
    expect(p).rejects.toMatchObject({ status, code: c });

  it('stockage non initialisé : 503', async () => {
    const s = new TaskService({
      tasks: repo({}),
      configuration: {
        read: async () => {
          throw new NotInitializedError();
        },
      } as never,
    });
    await expectProblem(s.list(), 503, 'SERVICE_UNAVAILABLE');
  });

  it('coche : conflits répétés (409), tâche disparue (404), autre erreur propagée', async () => {
    const conflicts = new TaskService({
      tasks: repo({ replace: fail('precondition') }),
      configuration: configuration(),
    });
    await expectProblem(conflicts.setDone(ID1, true), 409, 'CONCURRENT_MODIFICATION');
    expect(MAX_TASK_ATTEMPTS).toBe(5);
    const gone = new TaskService({
      tasks: repo({ replace: fail('not-found') }),
      configuration: configuration(),
    });
    await expectProblem(gone.setDone(ID1, true), 404, 'NOT_FOUND');
    const broken = new TaskService({
      tasks: repo({
        replace: async () => {
          throw new Error('panne');
        },
      }),
      configuration: configuration(),
    });
    await expect(broken.setDone(ID1, true)).rejects.toThrow('panne');
  });

  it('fiche et suppression : conflit à l’écriture (412), disparue (404), entité refusée (400)', async () => {
    const pre = new TaskService({
      tasks: repo({ replace: fail('precondition'), delete: fail('precondition') }),
      configuration: configuration(),
    });
    await expectProblem(pre.update(ID1, 1, { title: 'B' }), 412, 'PRECONDITION_FAILED');
    await expectProblem(pre.remove(ID1, 1), 412, 'PRECONDITION_FAILED');
    const gone = new TaskService({
      tasks: repo({ replace: fail('not-found'), delete: fail('not-found') }),
      configuration: configuration(),
    });
    await expectProblem(gone.update(ID1, 1, { title: 'B' }), 404, 'NOT_FOUND');
    await expectProblem(gone.remove(ID1, 1), 404, 'NOT_FOUND');
    const invalid = new TaskService({
      tasks: repo({
        replace: async () => {
          throw new EntityValidationError(['trop gros']);
        },
        create: async () => {
          throw new EntityValidationError(['trop gros']);
        },
        get: async () => null,
      }),
      configuration: configuration(),
    });
    await expectProblem(
      invalid.create(ID1, { title: 'B', description: null, categoryId: null }),
      400,
      'INVALID_TASK',
    );
    const panne = new TaskService({
      tasks: repo({
        replace: async () => {
          throw new Error('panne');
        },
        delete: async () => {
          throw new Error('panne');
        },
      }),
      configuration: configuration(),
    });
    await expect(panne.update(ID1, 1, { title: 'B' })).rejects.toThrow('panne');
    await expect(panne.remove(ID1, 1)).rejects.toThrow('panne');
    const updInvalid = new TaskService({
      tasks: repo({
        replace: async () => {
          throw new EntityValidationError(['trop gros']);
        },
      }),
      configuration: configuration(),
    });
    await expectProblem(updInvalid.update(ID1, 1, { title: 'B' }), 400, 'INVALID_TASK');
  });

  it('création concurrente : même contenu rendu, autre erreur propagée', async () => {
    let calls = 0;
    const racing = new TaskService({
      tasks: repo({
        get: async () => (calls++ === 0 ? null : { task: { ...task, title: 'B' }, etag: 'e' }),
        create: fail('exists'),
      }),
      configuration: configuration(),
    });
    const r = await racing.create(ID1, { title: 'B', description: null, categoryId: null });
    expect(r.created).toBe(false);
    const vanished = new TaskService({
      tasks: repo({ get: async () => null, create: fail('exists') }),
      configuration: configuration(),
    });
    await expect(
      vanished.create(ID1, { title: 'B', description: null, categoryId: null }),
    ).rejects.toBeInstanceOf(StorageConflictError);
    const broken = new TaskService({
      tasks: repo({
        get: async () => null,
        create: async () => {
          throw new Error('panne');
        },
      }),
      configuration: configuration(),
    });
    await expect(
      broken.create(ID1, { title: 'B', description: null, categoryId: null }),
    ).rejects.toThrow('panne');
  });
});
