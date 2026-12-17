/**
 * Restauration et import (V0.3.6.0, ADR-043) : confirmation, maintenance persistante, sauvegarde
 * préalable, écriture idempotente, contrôle d'intégrité, interruption à chaque étape et reprise
 * (y compris par un autre processus), repli sur la sauvegarde préalable, points d'accès et
 * intégration Azurite (plus de 100 opérations, suppressions conditionnelles).
 */
import { defaults } from '@monptisejour/shared/settings';
import request from 'supertest';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { backupService, createApp, privacyService, restoreService } from '../app';
import { loadConfig } from '../config';
import type { ItemState } from '../configuration/model';
import { ConfigurationService } from '../configuration/service';
import { BackupValidationSchema, RestoreResultSchema } from '../contracts';
import { createLogger } from '../logger';
import { createPersistence, type Persistence } from '../persistence';
import { ScheduleConflictError } from '../planning/repository';
import { ReservationService } from '../planning/service';
import type { HttpProblem } from '../problem';
import { CLIENT_HEADER } from '../security';
import { containerName, createContainerClient } from '../storage/blobStore';
import { azuriteStorage } from '../testing/azurite';
import { booking, fields, pricing } from '../testing/reservations';
import { analyzeBackup } from './document';
import { MAX_RESTORE_ATTEMPTS } from './restore';

const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from('png'),
]);
const PNG2 = Buffer.concat([PNG, Buffer.from('2')]);
const problem = (status: number, code: string) =>
  expect.objectContaining({ status, code }) as unknown as HttpProblem;
const logs = () => {
  const lines: Record<string, unknown>[] = [];
  return { logger: createLogger('debug', (l) => lines.push(JSON.parse(l))), lines };
};
const option = (id: string, name: string, state: ItemState, position: number) => ({
  id,
  name,
  state,
  position,
  createdAt: 'x',
  updatedAt: 'x',
});

/** Données de départ, sauvegarde B, puis données modifiées. */
async function scenario(persistence: Persistence = createPersistence({ kind: 'memory' })) {
  await persistence.initialize(() => new Date('2026-12-01T08:00:00.000Z'));
  const { logger, lines } = logs();
  const now = () => new Date('2026-12-17T10:00:00.000Z');
  const reservations = new ReservationService({
    planning: persistence.planning,
    configuration: persistence.configuration,
    now,
  });
  const configuration = new ConfigurationService({
    configuration: persistence.configuration,
    planning: persistence.planning,
    assets: persistence.assets,
    productVersion: '0.3.6.0',
    now,
  });
  await reservations.create({ id: 'r-1', ...fields({ pricing: pricing() }) });
  await reservations.create({ id: 'r-2', ...fields({ start: '2027-04-01', end: '2027-04-03' }) });
  let s = await persistence.configuration.read();
  await persistence.configuration.commit({
    base: s,
    platforms: [{ record: { ...s.platforms[2], state: 'deleted' }, create: false }],
    options: [
      { record: option('o-1', 'Option', 'active', 0), create: true },
      { record: option('o-2', 'Ancienne option', 'deleted', 1), create: true },
    ],
    updatedAt: 'x',
  });
  s = await persistence.configuration.read();
  await configuration.updateLogo(s.version, PNG, 'image/png');
  const backups = backupService(persistence, logger, now);
  const saved = await backups.manual();
  const savedState = await backups.consistentState();
  // Modifications après la sauvegarde.
  await reservations.remove('r-2', 1);
  await reservations.create({ id: 'r-3', ...fields({ start: '2027-05-01', end: '2027-05-04' }) });
  s = await persistence.configuration.read();
  await persistence.configuration.commit({
    base: s,
    settings: { ...s.settings, propertyName: 'Autre nom' },
    options: [{ record: { ...s.options[1], state: 'active' }, create: false }],
    updatedAt: 'x',
  });
  s = await persistence.configuration.read();
  await configuration.updateLogo(s.version, PNG2, 'image/png');
  const restore = restoreService(persistence, backups, logger, { now });
  return { persistence, backups, restore, reservations, saved, savedState, lines, logger, now };
}

const confirm = (sha256: string) => ({ sha256, acceptWarnings: false });

/** Contenu métier comparable (identifiants, réservations, paramètres, logo). */
async function content(p: Persistence) {
  const config = await p.configuration.read();
  const planning = await p.planning.read();
  const logo = config.settings.logoBlob ? await p.assets.get(config.settings.logoBlob) : null;
  return {
    propertyName: config.settings.propertyName,
    platforms: config.platforms.map((x) => [x.id, x.state]),
    options: config.options.map((x) => [x.id, x.state]),
    reservations: planning.reservations
      .map((r) => r.booking)
      .sort((a, b) => a.id.localeCompare(b.id)),
    logo: logo?.data.toString('hex') ?? null,
  };
}

describe('restauration : service', () => {
  it('restauration complète : contenu, logo, sauvegarde préalable, maintenance levée', async () => {
    const t = await scenario();
    const before = await content(t.persistence);
    const result = await t.restore.restoreStored(t.saved.id, confirm(t.saved.sha256));
    const after = await content(t.persistence);
    expect(after).toMatchObject({
      propertyName: t.savedState.config.settings.propertyName,
      options: [
        ['o-1', 'active'],
        ['o-2', 'deleted'],
      ],
      logo: PNG.toString('hex'),
    });
    expect(after.reservations.map((b) => b.id)).toEqual(['r-1', 'r-2']);
    expect(after.reservations).toEqual(
      t.savedState.planning.reservations
        .map((r) => r.booking)
        .sort((a, b) => a.id.localeCompare(b.id)),
    );
    const config = await t.persistence.configuration.read();
    expect(config.system.maintenance).toBeNull();
    expect(config.system.restore).toBeUndefined();
    expect(result.version).toBe(config.version);
    // Un seul logo conservé (anciens blobs supprimés).
    expect((await t.persistence.assets.list('logo-')).map((b) => b.name)).toEqual([
      config.settings.logoBlob,
    ]);
    // Sauvegarde préalable : état modifié, restaurable.
    const pre = await t.backups.analyzeStored(result.preRestore);
    expect(pre.content?.data.bookings.map((b) => b.id)).toEqual(['r-1', 'r-3']);
    expect(pre.content?.data.settings.propertyName).toBe(before.propertyName);
    // Révision incrémentée : une version lue avant la restauration est périmée.
    await expect(t.reservations.update('r-1', 1, fields())).rejects.toEqual(
      problem(412, 'PRECONDITION_FAILED'),
    );
    const events = t.lines.map((l) => l.message);
    expect(events).toEqual(
      expect.arrayContaining([
        'maintenance_enabled',
        'restore_started',
        'restore_succeeded',
        'maintenance_disabled',
      ]),
    );
    expect(JSON.stringify(t.lines)).not.toMatch(/Voyageur|REF-TEST/);
  });

  it('confirmation exigée : fichier invalide, empreinte différente, avertissements', async () => {
    const t = await scenario();
    await expect(t.restore.restoreStored(t.saved.id, confirm('0'.repeat(64)))).rejects.toEqual(
      problem(409, 'CONFIRMATION_REQUIRED'),
    );
    await expect(t.restore.importFile('{', confirm('x'))).rejects.toEqual(
      expect.objectContaining({
        status: 400,
        code: 'INVALID_BACKUP',
        extensions: { issues: expect.any(Array) },
      }),
    );
    const raw = JSON.stringify({
      schemaVersion: 7,
      settings: defaults,
      bookings: [booking('a', { name: '' })],
    });
    const sha = analyzeBackup(raw).sha256;
    await expect(t.restore.importFile(raw, confirm(sha))).rejects.toEqual(
      problem(409, 'CONFIRMATION_REQUIRED'),
    );
    // Rien n'a été modifié ni mis en maintenance.
    expect((await t.persistence.configuration.read()).system.maintenance).toBeNull();
    const result = await t.restore.importFile(raw, { sha256: sha, acceptWarnings: true });
    expect((await content(t.persistence)).reservations.map((b) => b.id)).toEqual(['a']);
    // Fichier importé conservé (reprise), plateformes du fichier, aucun logo.
    const kept = (await t.backups.list()).filter((b) => b.kind === 'import');
    expect(kept).toHaveLength(1);
    expect((await content(t.persistence)).logo).toBeNull();
    expect(await t.persistence.assets.list('logo-')).toEqual([]);
    expect(result.preRestore).toMatch(/^pre-restore\./);
  });

  it('maintenance déjà active : 503 ; écritures refusées pendant la maintenance', async () => {
    const t = await scenario();
    const s = await t.persistence.configuration.read();
    await t.persistence.configuration.writeSystem(
      { ...s.system, maintenance: { reason: 'restore', since: 'x' } },
      s,
    );
    await expect(t.restore.restoreStored(t.saved.id, confirm(t.saved.sha256))).rejects.toEqual(
      problem(503, 'MAINTENANCE'),
    );
  });

  it('aucune restauration en cours : reprise sans effet', async () => {
    const t = await scenario();
    expect(await t.restore.resume()).toBe(false);
  });

  it('l’activation de la maintenance fait échouer une écriture du planning lancée avant', async () => {
    const t = await scenario();
    const base = await t.persistence.planning.read();
    await t.persistence.planning.touch('x');
    await expect(t.persistence.planning.commit({ base, updatedAt: 'x' })).rejects.toBeInstanceOf(
      ScheduleConflictError,
    );
  });

  // Interruption à chaque étape, puis reprise par un autre processus (nouvelle instance).
  const steps: [string, (t: Awaited<ReturnType<typeof scenario>>) => void][] = [
    [
      'sauvegarde préalable',
      (t) => vi.spyOn(t.backups, 'createUnique').mockRejectedValueOnce(new Error('x')),
    ],
    [
      'écriture de la configuration',
      (t) =>
        vi.spyOn(t.persistence.configuration, 'replaceAll').mockRejectedValueOnce(new Error('x')),
    ],
    [
      'écriture du planning',
      (t) => vi.spyOn(t.persistence.planning, 'replaceAll').mockRejectedValueOnce(new Error('x')),
    ],
    [
      'contrôle d’intégrité',
      (t) => {
        const real = t.persistence.planning.replaceAll.bind(t.persistence.planning);
        vi.spyOn(t.persistence.planning, 'replaceAll').mockImplementationOnce((records, at) =>
          real(records.slice(1), at),
        );
      },
    ],
    [
      'lecture de la sauvegarde source',
      (t) => {
        const real = t.backups.analyzeStored.bind(t.backups);
        vi.spyOn(t.backups, 'analyzeStored')
          .mockImplementationOnce(real)
          .mockRejectedValueOnce(new Error('x'));
      },
    ],
  ];
  for (const [step, inject] of steps)
    it(`interruption (${step}) : maintenance maintenue, reprise par un autre processus`, async () => {
      const t = await scenario();
      inject(t);
      await expect(t.restore.restoreStored(t.saved.id, confirm(t.saved.sha256))).rejects.toEqual(
        problem(503, 'RESTORE_FAILED'),
      );
      const s = await t.persistence.configuration.read();
      expect(s.system.maintenance?.reason).toBe('restore');
      expect(s.system.restore).toMatchObject({ phase: 'restore', attempts: 1 });
      await expect(
        t.reservations.create({ id: 'r-9', ...fields({ start: '2027-08-01', end: '2027-08-04' }) }),
      ).rejects.toEqual(problem(503, 'MAINTENANCE'));
      expect(t.lines.find((l) => l.message === 'restore_failed')).toMatchObject({ attempts: 1 });
      // Autre processus : nouvelles instances sur le même stockage.
      const backups = backupService(t.persistence, t.logger, t.now);
      const other = restoreService(t.persistence, backups, t.logger, { now: t.now });
      expect(await other.resume()).toBe(true);
      const after = await t.persistence.configuration.read();
      expect(after.system.maintenance).toBeNull();
      expect((await content(t.persistence)).reservations.map((b) => b.id)).toEqual(['r-1', 'r-2']);
      // Une seule sauvegarde préalable si elle avait été créée avant l'interruption.
      const pre = (await backups.list()).filter((b) => b.kind === 'pre-restore');
      expect(pre).toHaveLength(1);
    });

  it('trois échecs : sauvegarde préalable restaurée par la même procédure', async () => {
    const t = await scenario();
    const before = await content(t.persistence);
    const spy = vi.spyOn(t.persistence.planning, 'replaceAll').mockRejectedValue(new Error('x'));
    await expect(t.restore.restoreStored(t.saved.id, confirm(t.saved.sha256))).rejects.toEqual(
      problem(503, 'RESTORE_FAILED'),
    );
    for (let i = 1; i < MAX_RESTORE_ATTEMPTS; i++) expect(await t.restore.resume()).toBe(true);
    const s = await t.persistence.configuration.read();
    expect(s.system.restore).toMatchObject({
      phase: 'fallback',
      attempts: 0,
      source: s.system.restore?.preRestore,
    });
    expect(t.lines.filter((l) => l.message === 'restore_failed').at(-1)).toMatchObject({
      fallback: true,
    });
    spy.mockRestore();
    expect(await t.restore.resume()).toBe(true);
    const after = await content(t.persistence);
    expect(after.reservations).toEqual(before.reservations);
    expect(after.propertyName).toBe(before.propertyName);
    expect(after.logo).toBe(before.logo);
    expect((await t.persistence.configuration.read()).system.maintenance).toBeNull();
  });

  it('échec en repli : nouvelles tentatives sur la sauvegarde préalable, sans fin de maintenance', async () => {
    const t = await scenario();
    vi.spyOn(t.persistence.planning, 'replaceAll').mockRejectedValue(new Error('x'));
    await t.restore.restoreStored(t.saved.id, confirm(t.saved.sha256)).catch(() => undefined);
    for (let i = 0; i < MAX_RESTORE_ATTEMPTS + 2; i++) await t.restore.resume();
    const s = await t.persistence.configuration.read();
    expect(s.system.restore).toMatchObject({ phase: 'fallback', attempts: 3 });
    expect(s.system.maintenance).not.toBeNull();
  });
});

describe('restauration : points d’accès', () => {
  const OWNER = '11111111-2222-4333-8444-555555555555';
  const config = loadConfig({
    NODE_ENV: 'test',
    AUTH_MODE: 'local',
    LOCAL_USER_OBJECT_ID: OWNER,
    ALLOWED_USER_OBJECT_IDS: OWNER,
  });
  const headers = { Origin: 'http://localhost:5173', [CLIENT_HEADER]: '1' };

  it('analyse, import confirmé (fichier de plus de 1 Mo), restauration, traces, état', async () => {
    const t = await scenario();
    const { logger, lines } = logs();
    const app = createApp({
      config,
      logger,
      persistence: t.persistence,
      services: {
        backups: t.backups,
        restore: t.restore,
        privacy: privacyService(t.persistence, logger),
      },
    });
    const raw = JSON.stringify({
      schemaVersion: 7,
      settings: { ...defaults, logo: '' },
      bookings: [booking('i-1', { notes: 'n'.repeat(4000) })],
      padding: 'x'.repeat(1_200_000),
    });
    const analysis = await request(app)
      .post('/api/v1/backups/validate')
      .set(headers)
      .set('Content-Type', 'application/json')
      .send(raw)
      .expect(200);
    const parsed = BackupValidationSchema.parse(analysis.body);
    expect(parsed).toMatchObject({ valid: true, summary: { reservations: 1, fromServer: false } });
    expect(analysis.body.content).toBeUndefined();
    await request(app)
      .post('/api/v1/backups/import')
      .set(headers)
      .set('Content-Type', 'application/json')
      .send(raw)
      .expect(409);
    const imported = await request(app)
      .post('/api/v1/backups/import')
      .set(headers)
      .set('Content-Type', 'application/json')
      .set('X-Backup-Sha256', parsed.sha256)
      .send(raw)
      .expect(200);
    const result = RestoreResultSchema.parse(imported.body);
    expect(imported.headers.etag).toBe(`"${result.version}"`);
    const boot = await request(app).get('/api/v1/bootstrap').expect(200);
    expect(boot.body).toMatchObject({
      version: result.version,
      maintenance: false,
      maintenanceReason: null,
    });
    // Restauration d'une sauvegarde du serveur.
    const stored = await request(app)
      .post(`/api/v1/backups/${t.saved.id}/validate`)
      .set(headers)
      .expect(200);
    expect(stored.body.valid).toBe(true);
    await request(app)
      .post(`/api/v1/backups/${t.saved.id}/restore`)
      .set(headers)
      .send({ sha256: stored.body.sha256, acceptWarnings: false, autre: 1 })
      .expect(400);
    await request(app)
      .post(`/api/v1/backups/${t.saved.id}/restore`)
      .set(headers)
      .send({ sha256: stored.body.sha256, acceptWarnings: false })
      .expect(200);
    expect(lines.filter((l) => l.message === 'traceability').map((l) => l.operation)).toEqual([
      'backup.import',
      'backup.restore',
    ]);
    await request(app).post('/api/v1/backups/import').set(headers).expect(400);
    await request(app).post('/api/v1/backups/manual.absent/validate').set(headers).expect(404);
    await request(app)
      .post('/api/v1/backups/validate')
      .set(headers)
      .set('Content-Type', 'text/plain')
      .send('x'.repeat(10 * 1024 * 1024 + 1))
      .expect(413);
  });

  it('maintenance visible dans /bootstrap avec son motif', async () => {
    const t = await scenario();
    const s = await t.persistence.configuration.read();
    await t.persistence.configuration.writeSystem(
      { ...s.system, maintenance: { reason: 'restore', since: 'x' } },
      s,
    );
    const app = createApp({ config, logger: logs().logger, persistence: t.persistence });
    const boot = await request(app).get('/api/v1/bootstrap').expect(200);
    expect(boot.body).toMatchObject({ maintenance: true, maintenanceReason: 'restore' });
  });
});

const cleanups: (() => Promise<void>)[] = [];
afterAll(async () => {
  for (const c of cleanups) await c();
});

describe('restauration sur Azurite', () => {
  it('plus de 100 réservations, suppressions conditionnelles, interruption et reprise', async () => {
    const { storage, cleanup } = await azuriteStorage(['Configuration', 'Planning']);
    cleanups.push(async () => {
      for (const base of ['assets', 'backups'] as const)
        await createContainerClient(storage, base).deleteIfExists();
      await cleanup();
    });
    expect(containerName(storage, 'backups')).toBe(`${storage.tablePrefix}backups`.toLowerCase());
    const persistence = createPersistence(storage);
    const t = await scenario(persistence);
    // Import de 120 réservations (transactions de 100 opérations au plus).
    const day = (n: number) =>
      new Date(Date.UTC(2028, 0, 1) + n * 86_400_000).toISOString().slice(0, 10);
    const many = Array.from({ length: 120 }, (_, i) =>
      booking(`m-${i}`, { start: day(3 * i), end: day(3 * i + 2) }),
    );
    const raw = JSON.stringify({ schemaVersion: 7, settings: defaults, bookings: many });
    await t.restore.importFile(raw, confirm(analyzeBackup(raw).sha256));
    expect((await persistence.planning.read()).reservations).toHaveLength(120);
    // Retour à la sauvegarde : 120 suppressions, interrompu une fois puis repris.
    vi.spyOn(persistence.planning, 'replaceAll').mockRejectedValueOnce(new Error('x'));
    await expect(t.restore.restoreStored(t.saved.id, confirm(t.saved.sha256))).rejects.toEqual(
      problem(503, 'RESTORE_FAILED'),
    );
    const other = restoreService(
      persistence,
      backupService(persistence, t.logger, t.now),
      t.logger,
      {
        now: t.now,
      },
    );
    expect(await other.resume()).toBe(true);
    const after = await content(persistence);
    expect(after.reservations.map((b) => b.id)).toEqual(['r-1', 'r-2']);
    expect(after.logo).toBe(PNG.toString('hex'));
    expect((await persistence.configuration.read()).system.maintenance).toBeNull();
  }, 60_000);
});
