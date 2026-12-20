/**
 * Sauvegardes du serveur (V0.3.6.0) : fichier au format 7 complété de la section `server`
 * (décision D2), analyse avant toute modification (AB21), lecture cohérente, création exclusive,
 * sauvegarde quotidienne et mensuelle, points d'accès et planification.
 */
import { analyzeContent } from '@monptisejour/shared/dataContent';
import { defaults } from '@monptisejour/shared/settings';
import request from 'supertest';
import manifest from '../../../version.json';
import { describe, expect, it, vi } from 'vitest';
import { backupService, createApp } from '../app';
import { loadConfig } from '../config';
import { BackupInfoSchema, BackupListSchema, BackupStatusSchema } from '../contracts';
import type { ItemState } from '../configuration/model';
import { createLogger } from '../logger';
import { createPersistence, type Persistence } from '../persistence';
import { ReservationService } from '../planning/service';
import type { HttpProblem } from '../problem';
import { CLIENT_HEADER } from '../security';
import { booking, fields, pricing } from '../testing/reservations';
import { analyzeBackup, buildBackup } from './document';
import { backupId, blobName, nextDailyRun } from './service';
import { Scheduler } from '../jobs/scheduler';

const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from('png'),
]);
const problem = (status: number, code: string) =>
  expect.objectContaining({ status, code }) as unknown as HttpProblem;
const silent = () => {
  const lines: Record<string, unknown>[] = [];
  return { logger: createLogger('debug', (l) => lines.push(JSON.parse(l))), lines };
};

/** Persistance en mémoire initialisée, avec deux réservations et un logo. */
async function setup(at = '2026-12-17T10:00:00.000Z') {
  const persistence = createPersistence({ kind: 'memory' });
  await persistence.initialize(() => new Date('2026-12-01T08:00:00.000Z'));
  const reservations = new ReservationService({
    planning: persistence.planning,
    configuration: persistence.configuration,
    now: () => new Date('2026-12-01T09:00:00.000Z'),
  });
  await reservations.create({ id: 'r-1', ...fields({ pricing: pricing() }) });
  await reservations.create({
    id: 'r-2',
    ...fields({ start: '2027-04-01', end: '2027-04-03', notes: 'Note fictive' }),
  });
  await persistence.assets.put('logo-1', PNG, 'image/png');
  const s = await persistence.configuration.read();
  await persistence.configuration.commit({
    base: s,
    settings: { ...s.settings, logoBlob: 'logo-1', logoContentType: 'image/png' },
    platforms: [{ record: { ...s.platforms[2], state: 'deleted' }, create: false }],
    options: [
      { record: option('o-1', 'Option active', 'active', 0, at), create: true },
      { record: option('o-2', 'Option supprimée', 'deleted', 1, at), create: true },
    ],
    updatedAt: at,
  });
  const { logger, lines } = silent();
  let now = new Date(at);
  const service = backupService(persistence, logger, () => now);
  return { persistence, service, lines, setNow: (iso: string) => (now = new Date(iso)) };
}

describe('fichier de sauvegarde', () => {
  it('format 9 (checklists comprises), section serveur, logo encodé', async () => {
    const { service } = await setup();
    const state = await service.consistentState();
    const raw = buildBackup(state.config, state.planning, state.logo, {
      kind: 'manual',
      productVersion: '0.3.6.0',
      createdAt: '2026-12-17T10:00:00.000Z',
    });
    // Lisible par l'analyse du prototype (champs inconnus ignorés).
    const proto = analyzeContent(raw, true, 'Sauvegarde');
    expect(proto.data.bookings.map((b) => b.id)).toEqual(['r-1', 'r-2']);
    expect(proto.data.settings.logo).toBe(`data:image/png;base64,${PNG.toString('base64')}`);
    const parsed = JSON.parse(raw);
    expect(parsed.schemaVersion).toBe(9);
    expect(parsed.checklists).toEqual([]);
    expect(parsed.server).toMatchObject({
      format: 1,
      kind: 'manual',
      productVersion: '0.3.6.0',
      configVersion: 2,
      scheduleVersion: 3,
      anonymized: {},
    });
    expect(parsed.server.deletedPlatforms.map((p: { id: string }) => p.id)).toEqual([
      state.config.platforms[2].id,
    ]);
    const analysis = analyzeBackup(raw);
    expect(analysis.valid).toBe(true);
    expect(analysis.summary).toEqual({
      format: 9,
      createdAt: '2026-12-17T10:00:00.000Z',
      reservations: 2,
      platforms: 3,
      options: 2,
      logo: true,
      tasks: 0,
      fromServer: true,
    });
    expect(analysis.content?.logo).toEqual({ data: PNG, contentType: 'image/png' });
    expect(analysis.content?.deletedPlatforms).toHaveLength(1);
    expect(analysis.content?.deletedOptions).toEqual([
      { id: 'o-2', name: 'Option supprimée', active: false },
    ]);
    expect(analysis.content?.data.settings.options.map((o) => o.id)).toEqual(['o-1']);
    expect(analysis.sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it('dates d’anonymisation conservées dans la section serveur', async () => {
    const { service } = await setup();
    const state = await service.consistentState();
    state.planning.reservations[0].anonymizedAt = '2026-12-17T03:30:00.000Z';
    const raw = buildBackup(state.config, state.planning, null, {
      kind: 'daily',
      productVersion: 'x',
      createdAt: 'y',
    });
    const analysis = analyzeBackup(raw);
    expect(analysis.content?.anonymized).toEqual({ 'r-1': '2026-12-17T03:30:00.000Z' });
    expect(analysis.content?.logo).toBeNull();
    expect(analysis.summary?.logo).toBe(false);
  });

  it('fichier du prototype (sans section serveur) accepté avec ses avertissements', () => {
    const raw = JSON.stringify({
      schemaVersion: 7,
      settings: JSON.parse(defaultSettingsJson()),
      bookings: [booking('a', { name: '' })],
    });
    const analysis = analyzeBackup(raw);
    expect(analysis.valid).toBe(true);
    expect(analysis.summary).toMatchObject({ fromServer: false, createdAt: null, reservations: 1 });
    expect(analysis.warnings.length).toBeGreaterThan(0);
    expect(analysis.content?.deletedPlatforms).toEqual([]);
  });

  it('refus sans troncature : JSON, versements, entité trop volumineuse, logo, section serveur', () => {
    const settings = JSON.parse(defaultSettingsJson());
    const file = (o: Record<string, unknown>) =>
      JSON.stringify({ schemaVersion: 7, settings, bookings: [], ...o });
    expect(analyzeBackup('{').errors[0]).toMatch(/JSON invalide/);
    expect(analyzeBackup('{').summary).toBeNull();
    const payments = Array.from({ length: 51 }, (_, i) => ({
      id: `p${i}`,
      date: '2026-12-01',
      amountCents: 100,
      taxCents: 0,
      label: '',
    }));
    const many = analyzeBackup(
      file({ bookings: [booking('a', { pricing: pricing(), payments })] }),
    );
    // Limite unique de 50 versements (V0.4.6.0, D9, AB21) : refus explicite par `shared`.
    expect(many.valid).toBe(false);
    expect(many.errors.join(' ')).toContain('trop de versements (50 maximum)');
    const big = analyzeBackup(
      file({
        bookings: [
          booking('a', {
            pricing: pricing(),
            payments: Array.from({ length: 50 }, (_, i) => ({
              id: `p${i}`.padEnd(64, 'x'),
              date: '2026-12-01',
              amountCents: 100,
              taxCents: 0,
              label: '\u0001'.repeat(200),
            })),
            notes: 'n'.repeat(5000),
          }),
        ],
      }),
    );
    expect(big.errors).toEqual([
      'Réservation n° 1 : trop volumineuse pour le stockage du serveur.',
    ]);
    const fake = 'data:image/png;base64,' + Buffer.from('pas une image').toString('base64');
    expect(analyzeBackup(file({ settings: { ...settings, logo: fake } })).errors).toEqual([
      'Logo : format différent du type déclaré.',
    ]);
    const heavy = 'data:image/png;base64,' + Buffer.alloc(2_000_001).toString('base64');
    expect(analyzeBackup(file({ settings: { ...settings, logo: heavy } })).errors).toEqual([
      'Logo trop volumineux (2 Mo au plus).',
    ]);
    expect(analyzeBackup(file({ server: { format: 2 } })).errors).toEqual([
      'Section propre au serveur invalide.',
    ]);
    const dup = settings.platforms[0];
    const server = {
      format: 1,
      productVersion: '0.3.6.0',
      kind: 'manual',
      configVersion: 1,
      scheduleVersion: 1,
      deletedPlatforms: [dup],
      deletedOptions: [],
      anonymized: {},
    };
    expect(analyzeBackup(file({ server })).errors).toEqual([
      `Élément supprimé en double : ${dup.id}.`,
    ]);
  });
});

describe('sauvegardes : service', () => {
  it('sauvegarde manuelle : manifeste, liste, contenu vérifié, état', async () => {
    const { service, lines } = await setup();
    const info = await service.manual();
    expect(BackupInfoSchema.parse(info)).toEqual(info);
    expect(info).toMatchObject({
      kind: 'manual',
      reservations: 2,
      productVersion: manifest.version,
    });
    expect(info.id).toMatch(/^manual\.20261217T100000Z-[0-9a-f]{6}$/);
    expect(await service.list()).toEqual([info]);
    const content = await service.content(info.id);
    expect(analyzeBackup(content).sha256).toBe(info.sha256);
    expect((await service.analyzeStored(info.id)).valid).toBe(true);
    expect(await service.status()).toEqual({
      lastSuccess: info,
      nextRunAt: '2026-12-18T02:00:00.000Z',
      maintenance: false,
    });
    const event = lines.find((l) => l.message === 'backup_succeeded');
    expect(event).toMatchObject({ kind: 'manual', reservations: 2 });
    // Aucune donnée personnelle ni montant dans les journaux.
    expect(JSON.stringify(lines)).not.toMatch(/Voyageur|REF-TEST|Note fictive/);
  });

  it('identifiant inconnu ou invalide : 404 ; blobs étrangers ignorés', async () => {
    const { service, persistence } = await setup();
    await expect(service.content('manual.absent')).rejects.toEqual(problem(404, 'NOT_FOUND'));
    await expect(service.content('../x')).rejects.toEqual(problem(404, 'NOT_FOUND'));
    await persistence.backups.put('daily/sans-manifeste.json', Buffer.from('{}'), 'x');
    await persistence.backups.put('autre.txt', Buffer.from('{}'), 'x');
    expect(await service.list()).toEqual([]);
    expect((await service.status()).lastSuccess).toBeNull();
  });

  it('identifiants publics et noms de blobs', () => {
    expect(blobName('daily.2026-12-17')).toBe('daily/2026-12-17.json');
    expect(blobName('pre-restore.20261217T100000Z-abcdef')).toBe(
      'pre-restore/20261217T100000Z-abcdef.json',
    );
    expect(blobName('daily/../x')).toBeNull();
    expect(backupId('monthly/2026-12.json')).toBe('monthly.2026-12');
    expect(backupId('autre/2026.json')).toBeNull();
    expect(backupId('daily/a.txt')).toBeNull();
  });

  it('maintenance : sauvegarde manuelle refusée (503), quotidienne différée', async () => {
    const { service, persistence } = await setup();
    const s = await persistence.configuration.read();
    await persistence.configuration.writeSystem(
      { ...s.system, maintenance: { reason: 'restore', since: 'x' } },
      s,
    );
    await expect(service.manual()).rejects.toEqual(problem(503, 'MAINTENANCE'));
    expect(await service.runDaily()).toBeNull();
    expect((await service.status()).maintenance).toBe(true);
  });

  it('stockage de sauvegarde indisponible : 503 BACKUP_UNAVAILABLE sans détail', async () => {
    const { service, persistence, lines } = await setup();
    vi.spyOn(persistence.backups, 'list').mockRejectedValue(
      Object.assign(new Error('secret détail'), { code: 'AuthorizationFailure' }),
    );
    await expect(service.list()).rejects.toEqual(problem(503, 'BACKUP_UNAVAILABLE'));
    expect(lines.at(-1)).toMatchObject({
      message: 'backup_storage_error',
      error: 'AuthorizationFailure',
    });
    expect(JSON.stringify(lines)).not.toContain('secret détail');
  });

  it('stockage non initialisé : 503 SERVICE_UNAVAILABLE', async () => {
    const persistence = createPersistence({ kind: 'memory' });
    const service = backupService(persistence, silent().logger);
    await expect(service.manual()).rejects.toEqual(problem(503, 'SERVICE_UNAVAILABLE'));
  });

  it('contenu altéré après écriture : échec signalé (BACKUP_FAILED)', async () => {
    const { service, persistence, lines } = await setup();
    vi.spyOn(persistence.backups, 'get').mockResolvedValue({
      data: Buffer.from('altéré'),
      contentType: 'application/json',
    });
    await expect(service.manual()).rejects.toEqual(problem(503, 'BACKUP_UNAVAILABLE'));
    expect(lines.find((l) => l.message === 'backup_failed')).toMatchObject({
      kind: 'manual',
      error: 'Error',
    });
  });

  it('lecture cohérente : relue si un marqueur change, abandon après cinq essais', async () => {
    const { service, persistence } = await setup();
    const real = persistence.planning.markerEtag.bind(persistence.planning);
    const spy = vi.spyOn(persistence.planning, 'markerEtag');
    spy.mockResolvedValueOnce('autre').mockImplementation(real);
    const state = await service.consistentState();
    expect(state.planning.reservations).toHaveLength(2);
    expect(spy).toHaveBeenCalledTimes(2);
    spy.mockResolvedValue('toujours-autre');
    await expect(service.consistentState()).rejects.toThrow('BACKUP_INCONSISTENT');
  });

  it('logo référencé mais absent du conteneur : sauvegarde sans logo', async () => {
    const { service, persistence } = await setup();
    await persistence.assets.delete('logo-1');
    expect((await service.consistentState()).logo).toBeNull();
  });
});

describe('sauvegarde quotidienne et mensuelle', () => {
  it('avant 3 h : différée ; à 3 h : quotidienne et mensuelle ; une seule par jour', async () => {
    const { service, setNow, persistence } = await setup('2026-12-17T01:00:00.000Z');
    await persistence.backups.create('daily/2026-12-16.json', Buffer.from('{}'), 'x', {
      sha256: 'a',
      kind: 'daily',
      createdat: '2026-12-16T02:00:00.000Z',
    });
    expect(await service.runDaily()).toBeNull(); // 2 h à Paris, dernière il y a 23 h
    setNow('2026-12-17T02:00:00.000Z'); // 3 h à Paris
    const daily = await service.runDaily();
    expect(daily?.id).toBe('daily.2026-12-17');
    const ids = (await service.list()).map((b) => b.id);
    expect(ids).toEqual(expect.arrayContaining(['daily.2026-12-17', 'monthly.2026-12']));
    expect(await service.runDaily()).toBeNull();
    setNow('2026-12-18T02:30:00.000Z');
    expect((await service.runDaily())?.id).toBe('daily.2026-12-18');
    // Mensuelle déjà présente : non réécrite.
    expect((await service.list()).filter((b) => b.kind === 'monthly')).toHaveLength(1);
  });

  it('rattrapage au démarrage : dernière sauvegarde de plus de 24 h, même avant 3 h', async () => {
    const { service } = await setup('2026-12-17T00:30:00.000Z');
    expect((await service.runDaily())?.id).toBe('daily.2026-12-17');
  });

  it('échec : journalisé, jamais propagé (planification)', async () => {
    const { service, persistence, lines } = await setup();
    vi.spyOn(persistence.backups, 'create').mockRejectedValue(new Error('panne'));
    expect(await service.runDaily()).toBeNull();
    expect(lines.at(-1)).toMatchObject({ message: 'backup_failed', kind: 'daily' });
  });

  it('prochaine exécution : 3 h à Paris, changements d’heure compris', () => {
    const at = (iso: string) => new Date(nextDailyRun(new Date(iso))).toISOString();
    expect(at('2026-12-17T01:00:00.000Z')).toBe('2026-12-17T02:00:00.000Z');
    expect(at('2026-12-17T02:00:00.000Z')).toBe('2026-12-18T02:00:00.000Z');
    expect(at('2027-03-27T12:00:00.000Z')).toBe('2027-03-28T01:00:00.000Z');
    expect(at('2027-10-30T12:00:00.000Z')).toBe('2027-10-31T02:00:00.000Z');
  });
});

describe('sauvegardes : points d’accès', () => {
  const OWNER = '11111111-2222-4333-8444-555555555555';
  const config = loadConfig({
    NODE_ENV: 'test',
    ALLOWED_USER_OBJECT_IDS: OWNER,
    AUTH_MODE: 'local',
    LOCAL_USER_OBJECT_ID: OWNER,
  });
  const headers = { Origin: 'http://localhost:5173', [CLIENT_HEADER]: '1' };

  function appFor(persistence: Persistence) {
    const { logger, lines } = silent();
    return { app: createApp({ config, logger, persistence }), lines };
  }

  it('sauvegarde manuelle, liste, état, téléchargement non mis en cache et tracé', async () => {
    const { persistence } = await setup();
    const { app, lines } = appFor(persistence);
    const created = await request(app).post('/api/v1/backups').set(headers).expect(201);
    const info = BackupInfoSchema.parse(created.body);
    const list = await request(app).get('/api/v1/backups').expect(200);
    expect(BackupListSchema.parse(list.body).backups).toEqual([info]);
    const status = await request(app).get('/api/v1/backups/status').expect(200);
    expect(BackupStatusSchema.parse(status.body).lastSuccess).toEqual(info);
    const download = await request(app).get(`/api/v1/backups/${info.id}/download`).expect(200);
    expect(download.headers['cache-control']).toBe('no-store');
    expect(download.headers['content-type']).toMatch(/^application\/json/);
    expect(download.headers['content-disposition']).toBe(
      `attachment; filename="MonPtiSejour-Sauvegarde-${info.id}.json"`,
    );
    expect(analyzeBackup(download.text).sha256).toBe(info.sha256);
    const traces = lines.filter((l) => l.message === 'traceability');
    expect(traces.map((t) => [t.operation, t.resourceId])).toEqual([
      ['backup.create', info.id],
      ['backup.download', info.id],
    ]);
    expect(traces[0]).toMatchObject({ userObjectId: OWNER, result: 'success' });
    await request(app).get('/api/v1/backups/manual.absent/download').expect(404);
    await request(app).get('/api/v1/backups/x..y/download').expect(404);
  });

  it('écriture sans en-têtes CSRF refusée ; stockage non initialisé : 503', async () => {
    const { persistence } = await setup();
    await request(appFor(persistence).app).post('/api/v1/backups').expect(403);
    const fresh = createPersistence({ kind: 'memory' });
    await request(appFor(fresh).app).get('/api/v1/backups').expect(503);
  });
});

describe('planification', () => {
  it('tâches dans l’ordre, échec journalisé sans bloquer, tours jamais doublés', async () => {
    const { logger, lines } = silent();
    const order: string[] = [];
    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    const scheduler = new Scheduler(
      [
        {
          name: 'a',
          run: async () => {
            order.push('a');
            await gate;
          },
        },
        {
          name: 'b',
          run: async () => {
            throw Object.assign(new Error('x'), { code: 'PANNE' });
          },
        },
        { name: 'c', run: async () => order.push('c') },
      ],
      logger,
    );
    const first = scheduler.tick();
    const second = scheduler.tick();
    expect(second).toBe(first);
    release();
    await first;
    expect(order).toEqual(['a', 'c']);
    expect(lines).toEqual([
      expect.objectContaining({ message: 'job_failed', job: 'b', error: 'PANNE' }),
    ]);
    await scheduler.tick();
    expect(order).toEqual(['a', 'c', 'a', 'c']);
  });

  it('minuteur : démarrage unique, tours périodiques, arrêt', async () => {
    vi.useFakeTimers();
    try {
      const run = vi.fn(async () => {});
      const scheduler = new Scheduler([{ name: 'j', run }], silent().logger);
      scheduler.start(1000);
      scheduler.start(1000);
      await vi.advanceTimersByTimeAsync(2500);
      expect(run).toHaveBeenCalledTimes(2);
      scheduler.stop();
      scheduler.stop();
      await vi.advanceTimersByTimeAsync(5000);
      expect(run).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
});

function option(id: string, name: string, state: ItemState, position: number, at: string) {
  return { id, name, state, position, createdAt: at, updatedAt: at };
}

/** Paramètres initiaux du prototype (format 7). */
function defaultSettingsJson() {
  return JSON.stringify(defaults);
}
