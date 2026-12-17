/**
 * Logo (V0.3.5.0) : format vérifié sur le contenu, nom unique par envoi, cohérence entre le blob
 * et la configuration en cas d'échec (décision 4), points d'accès.
 */
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { loadConfig } from '../config';
import { CONFIGURATION_PARTITION } from '../configuration/entities';
import { ConfigurationRepository } from '../configuration/repository';
import { ConfigurationService } from '../configuration/service';
import { LogoResponseSchema } from '../contracts';
import { PRINCIPAL_ID_HEADER } from '../identity';
import { createLogger } from '../logger';
import { createPersistence, type Persistence } from '../persistence';
import type { PlanningRepository } from '../planning/repository';
import type { HttpProblem } from '../problem';
import { CLIENT_HEADER } from '../security';
import { MemoryBlobStore } from '../storage/blobStore';
import { MemoryPartition } from '../storage/memoryPartition';
import { detectImageType } from './image';

const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from('png'),
]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2]);
const WEBP = Buffer.concat([
  Buffer.from('RIFF'),
  Buffer.from([0, 0, 0, 0]),
  Buffer.from('WEBPVP8 '),
]);
const problem = (status: number, code: string) =>
  expect.objectContaining({ status, code }) as unknown as HttpProblem;

describe('format réel des images', () => {
  it('PNG, JPEG et WebP reconnus ; autre contenu refusé', () => {
    expect([detectImageType(PNG), detectImageType(JPEG), detectImageType(WEBP)]).toEqual([
      'image/png',
      'image/jpeg',
      'image/webp',
    ]);
    for (const other of [Buffer.from('<svg/>'), Buffer.alloc(0), Buffer.from('RIFF0000WAVE')])
      expect(detectImageType(other)).toBeNull();
  });
});

async function setup() {
  const configuration = new ConfigurationRepository(new MemoryPartition(CONFIGURATION_PARTITION));
  await configuration.initialize('2026-12-17T08:00:00.000Z');
  const assets = new MemoryBlobStore();
  const service = new ConfigurationService({
    configuration,
    planning: {} as PlanningRepository,
    assets,
    productVersion: '0.0.0.0',
  });
  return { configuration, assets, service };
}

describe('logo : service', () => {
  it('envoi, remplacement (ancien blob supprimé), lecture, suppression', async () => {
    const { configuration, assets, service } = await setup();
    await expect(service.logo()).rejects.toEqual(problem(404, 'NOT_FOUND'));
    const first = await service.updateLogo(1, PNG, 'image/png');
    expect(first).toEqual({ version: 2, logoContentType: 'image/png' });
    const name = (await configuration.read()).settings.logoBlob!;
    expect(name).toMatch(/^logo-[0-9a-f-]{36}$/);
    expect(await service.logo()).toEqual({ data: PNG, contentType: 'image/png' });
    await service.updateLogo(2, JPEG, 'image/jpeg');
    const second = (await configuration.read()).settings.logoBlob!;
    expect(second).not.toBe(name);
    expect(assets.names()).toEqual([second]);
    expect(await service.deleteLogo(3)).toEqual({ version: 4, logoContentType: null });
    expect(assets.names()).toEqual([]);
    const s = (await configuration.read()).settings;
    expect([s.logoBlob, s.logoContentType]).toEqual([null, null]);
    await expect(service.deleteLogo(4)).rejects.toEqual(problem(404, 'NOT_FOUND'));
  });

  it('image refusée : format inconnu, type déclaré différent, trop volumineuse', async () => {
    const { service, assets } = await setup();
    await expect(service.updateLogo(1, Buffer.from('<svg/>'), 'image/png')).rejects.toEqual(
      problem(400, 'INVALID_IMAGE'),
    );
    await expect(service.updateLogo(1, PNG, 'image/jpeg')).rejects.toEqual(
      problem(400, 'INVALID_IMAGE'),
    );
    await expect(service.updateLogo(1, Buffer.alloc(2_000_001), 'image/png')).rejects.toEqual(
      problem(413, 'PAYLOAD_TOO_LARGE'),
    );
    expect(assets.names()).toEqual([]);
  });

  it('version périmée : nouveau blob retiré, logo en vigueur inchangé', async () => {
    const { service, assets, configuration } = await setup();
    await service.updateLogo(1, PNG, 'image/png');
    const before = assets.names();
    await expect(service.updateLogo(1, JPEG, 'image/jpeg')).rejects.toEqual(
      problem(412, 'PRECONDITION_FAILED'),
    );
    expect(assets.names()).toEqual(before);
    expect((await configuration.read()).settings.logoContentType).toBe('image/png');
  });

  it('écriture concurrente entre l’envoi et la transaction : nouveau blob retiré', async () => {
    const { service, assets, configuration } = await setup();
    const put = assets.put.bind(assets);
    assets.put = async (name, data, type) => {
      await put(name, data, type);
      // Autre processus : la configuration change entre l'envoi du blob et la transaction.
      const s = await configuration.read();
      await configuration.commit({
        base: s,
        settings: { ...s.settings, appName: 'Autre' },
        updatedAt: 'x',
      });
    };
    await expect(service.updateLogo(1, PNG, 'image/png')).rejects.toEqual(
      problem(412, 'PRECONDITION_FAILED'),
    );
    expect(assets.names()).toEqual([]);
  });

  it('issue incertaine (panne pendant la transaction) : nouveau blob conservé', async () => {
    const { service, assets, configuration } = await setup();
    configuration.commit = async () => {
      throw new Error('panne');
    };
    await expect(service.updateLogo(1, PNG, 'image/png')).rejects.toThrow('panne');
    expect(assets.names()).toHaveLength(1);
  });

  it('suppression de l’ancien blob en échec : sans effet sur le logo en vigueur', async () => {
    const { service, assets } = await setup();
    await service.updateLogo(1, PNG, 'image/png');
    assets.delete = async () => {
      throw new Error('panne');
    };
    expect((await service.updateLogo(2, JPEG, 'image/jpeg')).version).toBe(3);
    expect((await service.logo()).contentType).toBe('image/jpeg');
    expect((await service.deleteLogo(3)).version).toBe(4);
  });

  it('sans conteneur configuré : 503', async () => {
    const configuration = new ConfigurationRepository(new MemoryPartition(CONFIGURATION_PARTITION));
    await configuration.initialize('x');
    const service = new ConfigurationService({
      configuration,
      planning: {} as PlanningRepository,
      productVersion: '0',
    });
    await expect(service.updateLogo(1, PNG, 'image/png')).rejects.toEqual(
      problem(503, 'SERVICE_UNAVAILABLE'),
    );
  });
});

const OWNER = '11111111-2222-4333-8444-555555555555';
const ORIGIN = 'https://monptisejour.example';
const read = { [PRINCIPAL_ID_HEADER]: OWNER };
const write = (version?: number) => ({
  ...read,
  origin: ORIGIN,
  [CLIENT_HEADER]: '1',
  ...(version === undefined ? {} : { 'if-match': `"${version}"` }),
});

describe('logo : points d’accès', () => {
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
      logger: createLogger('error', () => {}),
      persistence,
    });
    await persistence.initialize();
  });

  it('PUT binaire (ETag), GET avec son type, DELETE ; nom interne jamais exposé', async () => {
    expect((await request(app).get('/api/v1/assets/logo').set(read)).status).toBe(404);
    const put = await request(app)
      .put('/api/v1/assets/logo')
      .set({ ...write(1), 'content-type': 'image/png' })
      .send(PNG);
    expect([put.status, put.headers.etag]).toEqual([200, '"2"']);
    expect(LogoResponseSchema.parse(put.body)).toEqual({
      version: 2,
      logoContentType: 'image/png',
    });
    const got = await request(app).get('/api/v1/assets/logo').set(read).buffer(true);
    expect([got.status, got.headers['content-type'], got.headers['cache-control']]).toEqual([
      200,
      'image/png',
      'no-store',
    ]);
    expect(Buffer.from(got.body).equals(PNG)).toBe(true);
    const boot = await request(app).get('/api/v1/bootstrap').set(read);
    expect(boot.body.settings.logoContentType).toBe('image/png');
    expect(JSON.stringify(boot.body)).not.toContain('logo-');
    const del = await request(app).delete('/api/v1/assets/logo').set(write(2));
    expect([del.status, del.body.logoContentType]).toEqual([200, null]);
  });

  it('refus : If-Match absent, type non pris en charge, trop volumineux, CSRF', async () => {
    const url = '/api/v1/assets/logo';
    expect(
      (
        await request(app)
          .put(url)
          .set({ ...write(), 'content-type': 'image/png' })
          .send(PNG)
      ).status,
    ).toBe(428);
    const svg = await request(app)
      .put(url)
      .set({ ...write(1), 'content-type': 'image/svg+xml' })
      .send(Buffer.from('<svg/>'));
    expect([svg.status, svg.body.code]).toEqual([400, 'INVALID_IMAGE']);
    const none = await request(app).put(url).set(write(1));
    expect(none.body.code).toBe('INVALID_IMAGE');
    const big = await request(app)
      .put(url)
      .set({ ...write(1), 'content-type': 'image/png' })
      .send(Buffer.concat([PNG, Buffer.alloc(2_000_000)]));
    expect([big.status, big.body.code]).toEqual([413, 'PAYLOAD_TOO_LARGE']);
    const csrf = await request(app)
      .put(url)
      .set({ ...read, 'content-type': 'image/png' })
      .send(PNG);
    expect(csrf.body.code).toBe('CSRF_REJECTED');
  });
});
