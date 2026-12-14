import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from './app';
import { loadConfig } from './config';
import { PRINCIPAL_ID_HEADER } from './identity';
import { createLogger } from './logger';
import { errorCode, pocRouter, step, type StorageProbe } from './pocDiagnostics';

const OWNER = '11111111-2222-4333-8444-555555555555';

function setup(probe: StorageProbe) {
  const lines: Record<string, unknown>[] = [];
  const logger = createLogger('debug', (l) => lines.push(JSON.parse(l)));
  const config = loadConfig({
    NODE_ENV: 'production',
    ALLOWED_USER_OBJECT_IDS: OWNER,
    PUBLIC_ORIGIN: 'https://app.example',
  });
  let t = 1000;
  const app = createApp({ config, logger, routers: [pocRouter(probe, logger, () => (t += 5))] });
  return { app, lines };
}

describe('diagnostic de stockage du POC (temporaire)', () => {
  it('étapes réussies et en échec, codes sans message', async () => {
    expect(await step('a', async () => 1)).toEqual({ name: 'a', ok: true });
    expect(
      await step('b', async () => {
        throw { code: 'AuthorizationPermissionMismatch', message: 'https://compte...' };
      }),
    ).toEqual({ name: 'b', ok: false, error: 'AuthorizationPermissionMismatch' });
    expect(errorCode({ statusCode: 403 })).toBe('403');
    expect(errorCode(new TypeError('x'))).toBe('TypeError');
    expect(errorCode(null)).toBe('UNKNOWN');
    expect(errorCode({ code: 'x'.repeat(200) })).toHaveLength(80);
  });

  it('réservé aux utilisateurs autorisés, résultat tracé', async () => {
    const { app, lines } = setup({ run: async () => [{ name: 'métier : table', ok: true }] });
    expect((await request(app).get('/api/v1/poc/storage')).status).toBe(401);
    const res = await request(app).get('/api/v1/poc/storage').set(PRINCIPAL_ID_HEADER, OWNER);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      ok: true,
      checks: [{ name: 'métier : table', ok: true }],
      durationMs: 5,
    });
    expect(lines).toContainEqual(
      expect.objectContaining({ operation: 'poc.storage', result: 'success', userObjectId: OWNER }),
    );
  });

  it('échec d’une étape : ok à false, tracé en échec', async () => {
    const { app, lines } = setup({
      run: async () => [{ name: 'sauvegarde : conteneur', ok: false, error: '403' }],
    });
    const res = await request(app).get('/api/v1/poc/storage').set(PRINCIPAL_ID_HEADER, OWNER);
    expect(res.body.ok).toBe(false);
    expect(lines).toContainEqual(expect.objectContaining({ result: 'failure' }));
  });

  it('erreur inattendue du diagnostic : 500 générique', async () => {
    const { app } = setup({
      run: async () => {
        throw Error('détail');
      },
    });
    const res = await request(app).get('/api/v1/poc/storage').set(PRINCIPAL_ID_HEADER, OWNER);
    expect(res.status).toBe(500);
    expect(res.body.code).toBe('INTERNAL_ERROR');
  });

  it('horloge réelle par défaut', async () => {
    const lines: string[] = [];
    const logger = createLogger('error', (l) => lines.push(l));
    const config = loadConfig({ AUTH_MODE: 'local' });
    const app = createApp({
      config,
      logger,
      routers: [pocRouter({ run: async () => [] }, logger)],
    });
    const res = await request(app).get('/api/v1/poc/storage');
    expect(res.body.ok).toBe(true);
    expect(res.body.durationMs).toBeGreaterThanOrEqual(0);
  });
});
