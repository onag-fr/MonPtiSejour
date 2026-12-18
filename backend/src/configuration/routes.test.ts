/**
 * Points d'accès de la configuration (V0.3.3.0) : tous les codes de réponse, avec le dépôt en
 * mémoire (Supertest). Les scénarios de concurrence entre processus sont vérifiés contre Azurite
 * (repository.test.ts) et par le test du serveur compilé.
 */
import { defaults } from '@monptisejour/shared/settings';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { loadConfig } from '../config';
import { BootstrapSchema, ProblemSchema, SettingsResponseSchema } from '../contracts';
import { PRINCIPAL_ID_HEADER, PRINCIPAL_NAME_HEADER } from '../identity';
import { createLogger } from '../logger';
import { createPersistence, type Persistence } from '../persistence';
import { CLIENT_HEADER } from '../security';

const OWNER = '11111111-2222-4333-8444-555555555555';
const ORIGIN = 'https://monptisejour.example';
const read = { [PRINCIPAL_ID_HEADER]: OWNER, [PRINCIPAL_NAME_HEADER]: 'Propriétaire' };
const write = (version: number | string) => ({
  ...read,
  origin: ORIGIN,
  [CLIENT_HEADER]: '1',
  'if-match': typeof version === 'number' ? `"${version}"` : version,
});

const general = {
  appName: 'MonPtiSéjour',
  propertyName: 'Les Chambres des Secrets',
  capacity: 8,
  adults: 7,
  children: 8,
  babies: 7,
  vehicles: 5,
  minNights: 2,
  arrival: '16:00',
  departure: '11:00',
  prep: 180,
  primary: '#52715f',
  nav: '#24332c',
};
const UUID = '6f1c2a4e-1b2c-4d3e-8f40-123456789abc';

let persistence: Persistence;
let app: ReturnType<typeof createApp>;

function setup(env: Record<string, string> = {}) {
  persistence = createPersistence({ kind: 'memory' });
  app = createApp({
    config: loadConfig({
      NODE_ENV: 'test',
      AUTH_MODE: 'easyauth',
      ALLOWED_USER_OBJECT_IDS: OWNER,
      PUBLIC_ORIGIN: ORIGIN,
      ...env,
    }),
    logger: createLogger('error', () => {}),
    persistence,
  });
}

beforeEach(async () => {
  setup();
  await persistence.initialize(() => new Date('2026-12-15T08:00:00Z'));
});

/** Ajoute une réservation fictive au planning (le module réservations arrive en V0.3.4.0). */
async function reservationUsing(platform: string, optionIds: string[] = []) {
  const store = (
    persistence.planning as unknown as { store: { transact: (o: unknown[]) => Promise<void> } }
  ).store;
  await store.transact([
    {
      kind: 'create',
      rowKey: `RESERVATION_${platform}${optionIds.join('')}`,
      properties: { platform, optionIdsJson: JSON.stringify(optionIds) },
    },
  ]);
}

describe('bootstrap et paramètres', () => {
  it('bootstrap : configuration sans réservations, version, utilisateur, horloge', async () => {
    const res = await request(app).get('/api/v1/bootstrap').set(read);
    expect(res.status).toBe(200);
    expect(res.headers.etag).toBe('"1"');
    expect(res.headers['cache-control']).toBe('no-store');
    const body = BootstrapSchema.parse(res.body);
    expect(body.version).toBe(1);
    expect(body.platforms.map((p) => p.id)).toEqual(['Airbnb', 'Booking', 'Direct']);
    expect(body.platforms[0]).toEqual({ ...defaults.platforms[0] });
    expect(body.options).toEqual([]);
    expect(body.user).toEqual({ objectId: OWNER, name: 'Propriétaire', signOut: true });
    expect(body.product.version).toMatch(/^\d+\.\d+\.\d+\.\d+$/);
    expect(body.propertyClock.timeZone).toBe('Europe/Paris');
    expect(body.propertyClock.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(body.maintenance).toBe(false);
    expect(body.settings.trackPayments).toBe(false);
    expect('createdAt' in body.settings).toBe(false);
  });

  it('heure simulée (démonstration, V0.4.6.0) : horloge de l’hébergement simulée', async () => {
    setup({ SIMULATED_NOW: '2026-12-03T17:30:00.000Z' });
    await persistence.initialize(() => new Date('2026-12-03T17:30:00Z'));
    const body = BootstrapSchema.parse(
      (await request(app).get('/api/v1/bootstrap').set(read)).body,
    );
    expect(body.propertyClock.date).toBe('2026-12-03');
    expect(body.propertyClock.time).toMatch(/^18:3\d$/);
  });

  it('authentification exigée ; stockage non initialisé : 503', async () => {
    expect((await request(app).get('/api/v1/bootstrap')).status).toBe(401);
    setup();
    const res = await request(app).get('/api/v1/settings').set(read);
    expect(res.status).toBe(503);
    expect(ProblemSchema.parse(res.body).code).toBe('SERVICE_UNAVAILABLE');
  });

  it('GET et PUT /settings : nouvelle version, ETag, valeurs enregistrées', async () => {
    const get = await request(app).get('/api/v1/settings').set(read);
    expect(SettingsResponseSchema.parse(get.body).settings.propertyName).toBe(
      'Les Chambres des Secrets',
    );
    const put = await request(app)
      .put('/api/v1/settings')
      .set(write(1))
      .send({ ...general, propertyName: 'Gîte de test', minNights: 3 });
    expect(put.status).toBe(200);
    expect(put.headers.etag).toBe('"2"');
    expect(put.body.version).toBe(2);
    expect(put.body.settings.propertyName).toBe('Gîte de test');
    expect(put.body.settings.pricing).toEqual(defaults.pricing);
    const again = await request(app).get('/api/v1/settings').set(read);
    expect(again.body.settings.minNights).toBe(3);
  });

  it('If-Match : 428 absent, 400 mal formé ou joker, 412 périmé (aucune écriture)', async () => {
    const headers = { ...read, origin: ORIGIN, [CLIENT_HEADER]: '1' };
    const missing = await request(app).put('/api/v1/settings').set(headers).send(general);
    expect([missing.status, missing.body.code]).toEqual([428, 'PRECONDITION_REQUIRED']);
    for (const bad of ['*', '1', 'W/"1"']) {
      const res = await request(app).put('/api/v1/settings').set(write(bad)).send(general);
      expect([res.status, res.body.code]).toEqual([400, 'INVALID_IF_MATCH']);
    }
    await request(app).put('/api/v1/settings').set(write(1)).send(general);
    const stale = await request(app)
      .put('/api/v1/settings')
      .set(write(1))
      .send({ ...general, propertyName: 'Écrasement' });
    expect([stale.status, stale.body.code, stale.body.title]).toEqual([
      412,
      'PRECONDITION_FAILED',
      'Version périmée',
    ]);
    const current = await request(app).get('/api/v1/settings').set(read);
    expect(current.body.settings.propertyName).toBe(general.propertyName);
    expect(current.body.version).toBe(2);
  });

  it('corps invalide : 400 avec les seuls noms des champs ; règle métier : INVALID_SETTINGS', async () => {
    const res = await request(app)
      .put('/api/v1/settings')
      .set(write(1))
      .send({ ...general, capacity: 'huit', inconnu: 'secret' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(res.body.detail).toContain('capacity');
    expect(JSON.stringify(res.body)).not.toContain('huit');
    // Adultes au-delà de la capacité : refusé par validSettings (shared), pas par Zod.
    const rule = await request(app)
      .put('/api/v1/settings')
      .set(write(1))
      .send({ ...general, adults: 9 });
    expect([rule.status, rule.body.code]).toEqual([400, 'INVALID_SETTINGS']);
    const empty = await request(app).put('/api/v1/settings').set(write(1)).send([]);
    expect(empty.body.detail).toContain('(corps)');
  });

  it('écritures sans en-tête du client : 403 CSRF', async () => {
    const res = await request(app)
      .put('/api/v1/settings')
      .set({ ...read, 'if-match': '"1"' })
      .send(general);
    expect([res.status, res.body.code]).toEqual([403, 'CSRF_REJECTED']);
  });
});

describe('rubrique Tarification (une transaction)', () => {
  const pricingBody = {
    pricing: { weekdayNightCents: 10000, weekendNightCents: null, cleaningCents: 0 },
    touristTaxRules: [
      { year: 2026, communalRateBp: 500, surchargeBp: 1000, capCents: 460 },
      { year: 2027, communalRateBp: null, surchargeBp: null, capCents: null },
    ],
    trackPayments: true,
    platforms: [
      { id: 'Airbnb', commissionRateBp: 1600, commissionVatBp: 2000, taxCollector: 'platform' },
      { id: 'Booking', commissionRateBp: null, commissionVatBp: null, taxCollector: null },
    ],
  };

  it('paramètres et taux des plateformes enregistrés ensemble', async () => {
    const res = await request(app).put('/api/v1/settings/pricing').set(write(1)).send(pricingBody);
    expect(res.status).toBe(200);
    expect(res.body.version).toBe(2);
    expect(res.body.settings.trackPayments).toBe(true);
    expect(res.body.settings.touristTaxRules).toHaveLength(2);
    expect(
      res.body.platforms.map((p: { commissionRateBp: number | null }) => p.commissionRateBp),
    ).toEqual([1600, null, 0]);
    expect(res.body.platforms[0].taxCollector).toBe('platform');
  });

  it('plateforme inconnue ou en double : refus sans écriture', async () => {
    const unknown = await request(app)
      .put('/api/v1/settings/pricing')
      .set(write(1))
      .send({ ...pricingBody, platforms: [{ ...pricingBody.platforms[0], id: 'Inconnue' }] });
    expect([unknown.status, unknown.body.code]).toEqual([404, 'NOT_FOUND']);
    const twice = await request(app)
      .put('/api/v1/settings/pricing')
      .set(write(1))
      .send({ ...pricingBody, platforms: [pricingBody.platforms[0], pricingBody.platforms[0]] });
    expect([twice.status, twice.body.code]).toEqual([400, 'INVALID_SETTINGS']);
    const dup = await request(app)
      .put('/api/v1/settings/pricing')
      .set(write(1))
      .send({
        ...pricingBody,
        touristTaxRules: [pricingBody.touristTaxRules[0], pricingBody.touristTaxRules[0]],
      });
    expect([dup.status, dup.body.code]).toEqual([400, 'INVALID_SETTINGS']);
    expect((await request(app).get('/api/v1/settings').set(read)).body.version).toBe(1);
  });
});

describe('plateformes', () => {
  it('création (201, idempotence : 409 ALREADY_EXISTS), modification, ordre conservé', async () => {
    const body = { id: UUID, name: 'Gîtes de France', color: '#123456', active: true };
    const created = await request(app).post('/api/v1/platforms').set(write(1)).send(body);
    expect(created.status).toBe(201);
    expect(created.body.platform).toEqual({
      ...body,
      commissionRateBp: null,
      commissionVatBp: null,
      taxCollector: null,
    });
    const replay = await request(app).post('/api/v1/platforms').set(write(2)).send(body);
    expect([replay.status, replay.body.code]).toEqual([409, 'ALREADY_EXISTS']);
    const updated = await request(app).put(`/api/v1/platforms/${UUID}`).set(write(2)).send({
      name: 'GDF',
      color: '#654321',
      active: false,
      managementUrl: 'https://gdf.fr/admin',
    });
    expect(updated.status).toBe(200);
    expect(updated.body.platform).toMatchObject({
      name: 'GDF',
      active: false,
      managementUrl: 'https://gdf.fr/admin',
    });
    const cleared = await request(app)
      .put(`/api/v1/platforms/${UUID}`)
      .set(write(3))
      .send({ name: 'GDF', color: '#654321', active: true });
    expect('managementUrl' in cleared.body.platform).toBe(false);
    const boot = await request(app).get('/api/v1/bootstrap').set(read);
    expect(boot.body.platforms.map((p: { id: string }) => p.id)).toEqual([
      'Airbnb',
      'Booking',
      'Direct',
      UUID,
    ]);
  });

  it('nom en double, URL dangereuse, identifiant invalide : refus', async () => {
    const dup = await request(app)
      .post('/api/v1/platforms')
      .set(write(1))
      .send({ id: UUID, name: 'airbnb', color: '#123456', active: true });
    expect([dup.status, dup.body.code]).toEqual([400, 'INVALID_SETTINGS']);
    const url = await request(app).post('/api/v1/platforms').set(write(1)).send({
      id: UUID,
      name: 'X',
      color: '#123456',
      active: true,
      managementUrl: 'javascript:alert(1)',
    });
    expect([url.status, url.body.code]).toEqual([400, 'INVALID_SETTINGS']);
    const id = await request(app)
      .post('/api/v1/platforms')
      .set(write(1))
      .send({ id: 'a/b', name: 'X', color: '#123456', active: true });
    expect([id.status, id.body.code]).toEqual([400, 'VALIDATION_ERROR']);
    const missing = await request(app)
      .put('/api/v1/platforms/inconnue')
      .set(write(1))
      .send({ name: 'X', color: '#123456', active: true });
    expect([missing.status, missing.body.code]).toEqual([404, 'NOT_FOUND']);
    const badParam = await request(app)
      .delete(`/api/v1/platforms/${'x'.repeat(65)}`)
      .set(write(1));
    expect(badParam.status).toBe(404);
  });

  it('suppression logique : 204, invisible ensuite, identifiant non réutilisable', async () => {
    const del = await request(app).delete('/api/v1/platforms/Booking').set(write(1));
    expect(del.status).toBe(204);
    expect(del.headers.etag).toBe('"2"');
    const boot = await request(app).get('/api/v1/bootstrap').set(read);
    expect(boot.body.platforms.map((p: { id: string }) => p.id)).toEqual(['Airbnb', 'Direct']);
    const again = await request(app).delete('/api/v1/platforms/Booking').set(write(2));
    expect(again.status).toBe(404);
    const reuse = await request(app)
      .post('/api/v1/platforms')
      .set(write(2))
      .send({ id: 'Booking', name: 'Booking', color: '#003580', active: true });
    expect([reuse.status, reuse.body.code]).toEqual([409, 'ALREADY_EXISTS']);
    // Le nom d'un élément supprimé redevient disponible (décision D2).
    const sameName = await request(app)
      .post('/api/v1/platforms')
      .set(write(2))
      .send({ id: UUID, name: 'Booking', color: '#003580', active: true });
    expect(sameName.status).toBe(201);
    // L'entité reste stockée pour l'intégrité des références (ADR-067).
    const snapshot = await persistence.configuration.read();
    expect(snapshot.platforms.find((p) => p.id === 'Booking')?.state).toBe('deleted');
  });

  it('plateforme utilisée : suppression refusée (409 IN_USE), désactivation possible', async () => {
    await reservationUsing('Airbnb');
    const del = await request(app).delete('/api/v1/platforms/Airbnb').set(write(1));
    expect([del.status, del.body.code]).toEqual([409, 'IN_USE']);
    const off = await request(app)
      .put('/api/v1/platforms/Airbnb')
      .set(write(1))
      .send({ name: 'Airbnb', color: '#ff5a5f', active: false });
    expect(off.status).toBe(200);
    expect(off.body.platform.active).toBe(false);
  });

  it('réservation créée pendant la suppression (autre processus) : élément désactivé, 409', async () => {
    // Le planning ne référence pas la plateforme à la vérification, mais à la relecture.
    let calls = 0;
    const original = persistence.planning.references.bind(persistence.planning);
    persistence.planning.references = async () => {
      if (++calls === 2) await reservationUsing('Direct');
      return original();
    };
    const del = await request(app).delete('/api/v1/platforms/Direct').set(write(1));
    expect([del.status, del.body.code]).toEqual([409, 'IN_USE']);
    const snapshot = await persistence.configuration.read();
    expect(snapshot.platforms.find((p) => p.id === 'Direct')?.state).toBe('disabled');
    expect(snapshot.version).toBe(3);
  });

  it('limites : 50 plateformes non supprimées au plus (409 LIMIT_REACHED)', async () => {
    let version = 1;
    for (let i = 0; i < 47; i++) {
      const res = await request(app)
        .post('/api/v1/platforms')
        .set(write(version))
        .send({ id: `p${i}`, name: `P${i}`, color: '#123456', active: true });
      expect(res.status).toBe(201);
      version = res.body.version;
    }
    const over = await request(app)
      .post('/api/v1/platforms')
      .set(write(version))
      .send({ id: 'p50', name: 'P50', color: '#123456', active: true });
    expect([over.status, over.body.code]).toEqual([409, 'LIMIT_REACHED']);
    // Une plateforme supprimée libère une place.
    const del = await request(app).delete('/api/v1/platforms/p0').set(write(version));
    const after = await request(app)
      .post('/api/v1/platforms')
      .set(write(Number(del.headers.etag.replaceAll('"', ''))))
      .send({ id: 'p50', name: 'P50', color: '#123456', active: true });
    expect(after.status).toBe(201);
  });
});

describe('options', () => {
  it('création, modification, suppression ; option utilisée : 409 IN_USE', async () => {
    const created = await request(app)
      .post('/api/v1/options')
      .set(write(1))
      .send({ id: 'velo', name: 'Vélos', active: true });
    expect(created.status).toBe(201);
    expect(created.body.option).toEqual({ id: 'velo', name: 'Vélos', active: true });
    const replay = await request(app)
      .post('/api/v1/options')
      .set(write(2))
      .send({ id: 'velo', name: 'Vélos', active: true });
    expect(replay.status).toBe(409);
    const updated = await request(app)
      .put('/api/v1/options/velo')
      .set(write(2))
      .send({ name: 'Vélos électriques', active: false });
    expect(updated.body.option).toEqual({ id: 'velo', name: 'Vélos électriques', active: false });
    await request(app)
      .post('/api/v1/options')
      .set(write(3))
      .send({ id: 'lit', name: 'Lit', active: true });
    await reservationUsing('Airbnb', ['lit']);
    const used = await request(app).delete('/api/v1/options/lit').set(write(4));
    expect([used.status, used.body.code]).toEqual([409, 'IN_USE']);
    const del = await request(app).delete('/api/v1/options/velo').set(write(4));
    expect(del.status).toBe(204);
    const boot = await request(app).get('/api/v1/bootstrap').set(read);
    expect(boot.body.options).toEqual([{ id: 'lit', name: 'Lit', active: true }]);
    const missing = await request(app)
      .put('/api/v1/options/velo')
      .set(write(5))
      .send({ name: 'X', active: true });
    expect(missing.status).toBe(404);
  });
});

describe('maintenance (SYSTEM, ADR-068)', () => {
  it('écritures refusées (503 MAINTENANCE), lectures possibles, signalée au bootstrap', async () => {
    const base = await persistence.configuration.read();
    await persistence.configuration.writeSystem(
      { ...base.system, maintenance: { reason: 'restauration', since: '2026-12-15T09:00:00Z' } },
      base,
    );
    const res = await request(app).put('/api/v1/settings').set(write(2)).send(general);
    expect([res.status, res.body.code]).toEqual([503, 'MAINTENANCE']);
    const boot = await request(app).get('/api/v1/bootstrap').set(read);
    expect(boot.status).toBe(200);
    expect(boot.body.maintenance).toBe(true);
  });
});
