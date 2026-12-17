/**
 * Heure de démonstration (V0.4.6.1) : point d'accès présent seulement avec une heure simulée,
 * heure de l'hébergement déplacée (changements d'heure compris), valeurs invalides refusées,
 * opération tracée.
 */
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { createClock, loadConfig } from '../config';
import { BootstrapSchema, DemoClockResponseSchema } from '../contracts';
import { PRINCIPAL_ID_HEADER, PRINCIPAL_NAME_HEADER } from '../identity';
import { createLogger } from '../logger';
import { createPersistence } from '../persistence';
import { CLIENT_HEADER } from '../security';

const OWNER = '11111111-2222-4333-8444-555555555555';
const ORIGIN = 'https://monptisejour.example';
const read = { [PRINCIPAL_ID_HEADER]: OWNER, [PRINCIPAL_NAME_HEADER]: 'Propriétaire' };
const write = { ...read, origin: ORIGIN, [CLIENT_HEADER]: '1' };

async function setup(env: Record<string, string> = { SIMULATED_NOW: '2026-12-03T17:30:00Z' }) {
  const lines: Record<string, unknown>[] = [];
  const persistence = createPersistence({ kind: 'memory' });
  const app = createApp({
    config: loadConfig({
      NODE_ENV: 'test',
      AUTH_MODE: 'easyauth',
      ALLOWED_USER_OBJECT_IDS: OWNER,
      PUBLIC_ORIGIN: ORIGIN,
      ...env,
    }),
    logger: createLogger('info', (l) => lines.push(JSON.parse(l))),
    persistence,
  });
  await persistence.initialize(() => new Date('2026-12-03T17:30:00Z'));
  return { app, lines };
}
const setClock = (app: Awaited<ReturnType<typeof setup>>['app'], body: object) =>
  request(app).put('/api/v1/demo/clock').set(write).send(body);
const propertyClock = async (app: Awaited<ReturnType<typeof setup>>['app']) =>
  BootstrapSchema.parse((await request(app).get('/api/v1/bootstrap').set(read)).body).propertyClock;

describe('heure de démonstration (V0.4.6.1)', () => {
  it('heure de l’hébergement déplacée, puis lue par /bootstrap ; opération tracée', async () => {
    const { app, lines } = await setup();
    const res = await setClock(app, { date: '2027-07-14', time: '10:15' });
    expect(res.status).toBe(200);
    const body = DemoClockResponseSchema.parse(res.body);
    expect(body.propertyClock).toMatchObject({ date: '2027-07-14', timeZone: 'Europe/Paris' });
    expect(body.propertyClock.time).toMatch(/^10:1[5-6]$/);
    expect((await propertyClock(app)).date).toBe('2027-07-14');
    expect(lines.find((l) => l.message === 'traceability')).toMatchObject({
      operation: 'demo.clock',
      resourceId: 'clock',
      userObjectId: OWNER,
    });
  });

  it('changements d’heure : heure inexistante décalée, heure répétée à sa première occurrence', async () => {
    const { app } = await setup();
    const spring = await setClock(app, { date: '2027-03-28', time: '02:30' });
    expect(spring.body.propertyClock.time).toMatch(/^03:3[0-1]$/);
    const autumn = await setClock(app, { date: '2026-10-25', time: '02:30' });
    expect(autumn.body.propertyClock.time).toMatch(/^02:3[0-1]$/);
    const winter = await setClock(app, { date: '2026-12-31', time: '23:59' });
    expect(winter.body.propertyClock.date).toBe('2026-12-31');
  });

  it('valeurs invalides refusées sans déplacer l’heure', async () => {
    const { app } = await setup();
    for (const body of [
      { date: '2027-02-30', time: '10:00' },
      { date: '1999-12-31', time: '10:00' },
      { date: '2027-01-01', time: '24:00' },
      { date: '2027-01-01', time: '9:00' },
      { date: '2027-01-01', time: '10:00', extra: true },
      {},
    ])
      expect((await setClock(app, body)).status, JSON.stringify(body)).toBe(400);
    expect((await propertyClock(app)).date).toBe('2026-12-03');
  });

  it('heure réelle : point d’accès absent (404) ; authentification et anti-CSRF exigés', async () => {
    const real = await setup({});
    expect((await setClock(real.app, { date: '2027-01-01', time: '10:00' })).status).toBe(404);
    const demo = await setup();
    expect(
      (
        await request(demo.app)
          .put('/api/v1/demo/clock')
          .send({ date: '2027-01-01', time: '10:00' })
      ).status,
    ).toBe(401);
    expect(
      (
        await request(demo.app)
          .put('/api/v1/demo/clock')
          .set(read)
          .send({ date: '2027-01-01', time: '10:00' })
      ).status,
    ).toBe(403);
  });

  it('horloge du serveur : déplaçable seulement en démonstration', () => {
    expect(createClock({ simulatedNow: null }).set).toBeNull();
    const clock = createClock({ simulatedNow: '2026-12-03T17:30:00Z' });
    clock.set!(new Date('2030-01-01T00:00:00Z'));
    expect(clock.now().getTime() - Date.parse('2030-01-01T00:00:00Z')).toBeLessThan(1000);
  });
});
