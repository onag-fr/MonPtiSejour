/**
 * Points d'accès des réservations (V0.3.4.0) : tous les codes de réponse, avec le dépôt en mémoire
 * (Supertest). La concurrence entre processus est vérifiée contre Azurite (npm run concurrency).
 */
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { loadConfig } from '../config';
import { ProblemSchema, ReservationListSchema, ReservationResponseSchema } from '../contracts';
import { PRINCIPAL_ID_HEADER, PRINCIPAL_NAME_HEADER } from '../identity';
import { createLogger } from '../logger';
import { createPersistence, type Persistence } from '../persistence';
import { CLIENT_HEADER } from '../security';
import { fields } from '../testing/reservations';

const OWNER = '11111111-2222-4333-8444-555555555555';
const ORIGIN = 'https://monptisejour.example';
const ID = '6f1c2a4e-1b2c-4d3e-8f40-123456789abc';
const read = { [PRINCIPAL_ID_HEADER]: OWNER, [PRINCIPAL_NAME_HEADER]: 'Propriétaire' };
const write = (version?: number | string) => ({
  ...read,
  origin: ORIGIN,
  [CLIENT_HEADER]: '1',
  ...(version === undefined
    ? {}
    : { 'if-match': typeof version === 'number' ? `"${version}"` : version }),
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

const create = (body: object = { id: ID, ...fields() }) =>
  request(app).post('/api/v1/reservations').set(write()).send(body);

describe('réservations : lecture et écriture', () => {
  it('création (201, ETag "1"), lecture, liste ; écriture tracée sans donnée personnelle', async () => {
    const created = await create();
    expect(created.status).toBe(201);
    expect(created.headers.etag).toBe('"1"');
    const body = ReservationResponseSchema.parse(created.body);
    expect([body.version, body.reservation.id, body.warnings]).toEqual([1, ID, []]);
    const one = await request(app).get(`/api/v1/reservations/${ID}`).set(read);
    expect([one.status, one.headers.etag, one.body.reservation.name]).toEqual([
      200,
      '"1"',
      'Voyageur fictif',
    ]);
    const list = await request(app).get('/api/v1/reservations?status=upcoming').set(read);
    expect(ReservationListSchema.parse(list.body).reservations).toHaveLength(1);
    expect(list.headers['cache-control']).toBe('no-store');
    const traced = lines.find((l) => l.message === 'traceability');
    expect(traced).toMatchObject({
      operation: 'reservation.create',
      resourceId: ID,
      userObjectId: OWNER,
    });
    expect(JSON.stringify(lines)).not.toContain('Voyageur fictif');
  });

  it('compteur du planning au bootstrap (V0.4.3.0) : incrémenté à chaque écriture', async () => {
    const planningVersion = async () =>
      (await request(app).get('/api/v1/bootstrap').set(read)).body.planningVersion as number;
    const start = await planningVersion();
    expect((await create()).status).toBe(201);
    expect(await planningVersion()).toBe(start + 1);
    const removed = await request(app).delete(`/api/v1/reservations/${ID}`).set(write(1));
    expect(removed.status).toBe(204);
    expect(await planningVersion()).toBe(start + 2);
  });

  it('modification et suppression avec If-Match ; 428, 412, 400', async () => {
    await create();
    const url = `/api/v1/reservations/${ID}`;
    expect((await request(app).put(url).set(write()).send(fields())).status).toBe(428);
    expect((await request(app).put(url).set(write('*')).send(fields())).body.code).toBe(
      'INVALID_IF_MATCH',
    );
    expect((await request(app).put(url).set(write(5)).send(fields())).status).toBe(412);
    const updated = await request(app)
      .put(url)
      .set(write(1))
      .send(fields({ notes: 'Note' }));
    expect([updated.status, updated.headers.etag, updated.body.reservation.notes]).toEqual([
      200,
      '"2"',
      'Note',
    ]);
    expect((await request(app).delete(url).set(write(1))).status).toBe(412);
    expect((await request(app).delete(url).set(write())).status).toBe(428);
    const deleted = await request(app).delete(url).set(write(2));
    expect(deleted.status).toBe(204);
    expect((await request(app).get(url).set(read)).status).toBe(404);
    expect(lines.filter((l) => l.message === 'traceability').map((l) => l.operation)).toEqual([
      'reservation.create',
      'reservation.update',
      'reservation.delete',
    ]);
  });

  it('création rejouée : 409 ALREADY_EXISTS', async () => {
    await create();
    const again = await create();
    expect([again.status, again.body.code]).toEqual([409, 'ALREADY_EXISTS']);
  });

  it('chevauchement : 409 OVERLAP avec les réservations concernées', async () => {
    await create();
    const res = await create({ id: 'autre', ...fields({ name: 'Autre', start: '2027-03-02' }) });
    const p = ProblemSchema.parse(res.body);
    expect([res.status, p.code, p.conflicts?.map((c) => c.id)]).toEqual([409, 'OVERLAP', [ID]]);
    expect(JSON.stringify(res.body)).not.toContain('Voyageur fictif');
  });

  it('refus motivé : 400 INVALID_RESERVATION avec les motifs', async () => {
    const res = await create({ id: ID, ...fields({ adults: 0, name: '' }) });
    expect([res.status, res.body.code, res.body.issues]).toEqual([
      400,
      'INVALID_RESERVATION',
      ['guests', 'name'],
    ]);
  });
});

describe('réservations : requêtes refusées', () => {
  it.each([
    ['champ inconnu', { id: ID, ...fields(), inconnu: 1 }],
    ['identifiant absent', fields()],
    ['nombre non entier', { id: ID, ...fields({ adults: 1.5 }) }],
  ])('corps invalide (%s) : 400 VALIDATION_ERROR', async (_, body) => {
    const res = await create(body);
    expect([res.status, res.body.code]).toEqual([400, 'VALIDATION_ERROR']);
  });

  it('identifiant dans le corps d’une modification : refusé', async () => {
    await create();
    const res = await request(app)
      .put(`/api/v1/reservations/${ID}`)
      .set(write(1))
      .send({ id: 'autre', ...fields() });
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it.each(['status=demain', 'from=2027-3-1', 'inconnu=1', 'platformId=a%2Fb'])(
    'filtre invalide (%s) : 400 INVALID_QUERY',
    async (query) => {
      const res = await request(app).get(`/api/v1/reservations?${query}`).set(read);
      expect([res.status, res.body.code]).toEqual([400, 'INVALID_QUERY']);
    },
  );

  it('identifiant d’adresse invalide : 404', async () => {
    const id = 'a'.repeat(65);
    expect((await request(app).get(`/api/v1/reservations/${id}`).set(read)).status).toBe(404);
  });

  it('sans identité : 401 ; sans en-tête de l’interface : 403', async () => {
    expect((await request(app).get('/api/v1/reservations')).status).toBe(401);
    const res = await request(app)
      .post('/api/v1/reservations')
      .set({ ...read, origin: ORIGIN })
      .send({ id: ID, ...fields() });
    expect([res.status, res.body.code]).toEqual([403, 'CSRF_REJECTED']);
  });

  it('stockage non initialisé : 503', async () => {
    persistence = createPersistence({ kind: 'memory' });
    app = createApp({
      config: loadConfig({ NODE_ENV: 'test', AUTH_MODE: 'local' }),
      logger: createLogger('error', () => {}),
      persistence,
    });
    const res = await request(app).get('/api/v1/reservations');
    expect([res.status, res.body.code]).toEqual([503, 'SERVICE_UNAVAILABLE']);
  });
});
