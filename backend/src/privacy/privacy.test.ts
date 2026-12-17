/**
 * Anonymisation à 24 mois (V0.3.6.0, AB13, décisions D3 et D4) : règles, délai, idempotence,
 * reprise après conflit, maintenance, anonymisation anticipée, après une restauration, points
 * d'accès et journaux sans donnée personnelle.
 */
import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { backupService, createApp, privacyService, restoreService } from '../app';
import { analyzeBackup } from '../backups/document';
import { loadConfig } from '../config';
import { createLogger } from '../logger';
import { createPersistence } from '../persistence';
import { ScheduleConflictError } from '../planning/repository';
import { ReservationService } from '../planning/service';
import { errorHandler, type HttpProblem } from '../problem';
import { privacyRouter } from './routes';
import { CLIENT_HEADER } from '../security';
import { booking, fields, pricing } from '../testing/reservations';
import {
  ANONYMIZED_NAME,
  anonymizationDate,
  anonymizeBooking,
  isDue,
  needsAnonymization,
} from './anonymize';

const problem = (status: number, code: string) =>
  expect.objectContaining({ status, code }) as unknown as HttpProblem;
const payments = [
  { id: 'p1', date: '2024-10-01', amountCents: 20000, taxCents: 0, label: 'Acompte Dupont' },
  { id: 'p2', date: '2024-10-15', amountCents: -5000, taxCents: 0, label: 'Geste commercial' },
];

describe('règles d’anonymisation', () => {
  it('délai de 24 mois après le départ, fins de mois et 29 février', () => {
    expect(anonymizationDate('2026-12-17')).toBe('2028-12-17');
    expect(anonymizationDate('2024-02-29')).toBe('2026-02-28');
    expect(anonymizationDate('2026-08-31')).toBe('2028-08-31');
    expect(anonymizationDate('2028-01-31', 1)).toBe('2028-02-29');
    expect(anonymizationDate('2026-11-30', 2)).toBe('2027-01-30');
    expect(isDue({ end: '2024-12-17' }, '2026-12-16')).toBe(false);
    expect(isDue({ end: '2024-12-17' }, '2026-12-17')).toBe(true);
  });

  it('champs effacés ou remplacés, données financières et séjour conservés, idempotent', () => {
    const b = booking('a', {
      name: 'Jean Dupont',
      reference: 'HM123',
      notes: 'Allergie',
      welcome: 'Boîte à clés',
      pricing: pricing(),
      payments,
    });
    const a = anonymizeBooking(b);
    expect(a).toEqual({
      ...b,
      name: ANONYMIZED_NAME,
      reference: '',
      notes: '',
      welcome: 'À définir',
      payments: [
        { ...payments[0], label: '' },
        { ...payments[1], label: 'Anonymisé' },
      ],
    });
    expect(anonymizeBooking(a)).toEqual(a);
    expect(needsAnonymization(b)).toBe(true);
    expect(needsAnonymization(a)).toBe(false);
    expect(anonymizeBooking(booking('b')).payments).toBeUndefined();
  });
});

async function setup() {
  const persistence = createPersistence({ kind: 'memory' });
  await persistence.initialize(() => new Date('2024-01-01T08:00:00.000Z'));
  const lines: Record<string, unknown>[] = [];
  const logger = createLogger('debug', (l) => lines.push(JSON.parse(l)));
  let now = new Date('2024-06-01T10:00:00.000Z');
  const clock = () => now;
  const reservations = new ReservationService({
    planning: persistence.planning,
    configuration: persistence.configuration,
    now: clock,
  });
  await reservations.create({
    id: 'old',
    ...fields({
      name: 'Jean Dupont',
      start: '2024-09-28',
      end: '2024-10-01',
      notes: 'Note privée',
      pricing: pricing(),
      payments,
    }),
  });
  await reservations.create({
    id: 'recent',
    ...fields({ name: 'Marie Martin', start: '2026-11-01', end: '2026-11-04' }),
  });
  now = new Date('2026-12-17T10:00:00.000Z');
  const privacy = privacyService(persistence, logger, clock);
  return { persistence, privacy, reservations, lines, logger, clock };
}

const read = async (p: ReturnType<typeof createPersistence>, id: string) =>
  (await p.planning.read()).reservations.find((r) => r.booking.id === id)!;

describe('anonymisation : traitement', () => {
  it('réservations dont le délai est écoulé seulement ; idempotent ; journaux sans nom', async () => {
    const t = await setup();
    const before = await read(t.persistence, 'old');
    expect(await t.privacy.run()).toBe(1);
    const after = await read(t.persistence, 'old');
    expect(after.booking).toEqual(anonymizeBooking(before.booking));
    expect(after.booking.pricing).toEqual(before.booking.pricing);
    expect(after.revision).toBe(before.revision + 1);
    expect(after.anonymizedAt).toBe('2026-12-17T10:00:00.000Z');
    expect((await read(t.persistence, 'recent')).booking.name).toBe('Marie Martin');
    expect(await t.privacy.run()).toBe(0);
    expect(t.lines.find((l) => l.message === 'anonymization_completed')).toMatchObject({
      anonymized: 1,
      due: 1,
      duringRestore: false,
    });
    expect(JSON.stringify(t.lines)).not.toMatch(/Dupont|Martin|Note privée/);
  });

  it('maintenance : différée, sauf pendant une restauration', async () => {
    const t = await setup();
    const s = await t.persistence.configuration.read();
    await t.persistence.configuration.writeSystem(
      { ...s.system, maintenance: { reason: 'restore', since: 'x' } },
      s,
    );
    expect(await t.privacy.run()).toBe(0);
    expect(await t.privacy.run({ duringRestore: true })).toBe(1);
  });

  it('modification concurrente : relue puis anonymisée', async () => {
    const t = await setup();
    const real = t.persistence.planning.commit.bind(t.persistence.planning);
    vi.spyOn(t.persistence.planning, 'commit').mockImplementationOnce(async () => {
      const r = await read(t.persistence, 'old');
      await real({
        base: await t.persistence.planning.read(),
        put: {
          record: { ...r, booking: { ...r.booking, notes: 'Nouvelle note' }, revision: 2 },
          etag: r.etag,
        },
        updatedAt: 'x',
      });
      throw new ScheduleConflictError();
    });
    expect(await t.privacy.run()).toBe(1);
    expect((await read(t.persistence, 'old')).booking.notes).toBe('');
  });

  it('réservation modifiée par un autre processus entre la lecture et l’écriture', async () => {
    const t = await setup();
    const real = t.persistence.planning.read.bind(t.persistence.planning);
    let calls = 0;
    vi.spyOn(t.persistence.planning, 'read').mockImplementation(async () => {
      const snapshot = await real();
      // Deuxième lecture (dans l'écriture) : ETag différent de la liste initiale.
      if (++calls === 2)
        return {
          ...snapshot,
          reservations: snapshot.reservations.map((r) => ({ ...r, etag: 'autre' })),
        };
      return snapshot;
    });
    expect(await t.privacy.run()).toBe(1);
  });

  it('erreur de stockage : propagée (journalisée par la planification)', async () => {
    const t = await setup();
    vi.spyOn(t.persistence.planning, 'commit').mockRejectedValue(new Error('panne'));
    await expect(t.privacy.run()).rejects.toThrow('panne');
  });

  it('réservation supprimée entre la lecture et l’écriture : ignorée', async () => {
    const t = await setup();
    const real = t.persistence.planning.read.bind(t.persistence.planning);
    let calls = 0;
    vi.spyOn(t.persistence.planning, 'read').mockImplementation(async () => {
      const snapshot = await real();
      return ++calls >= 2 ? { ...snapshot, reservations: [] } : snapshot;
    });
    expect(await t.privacy.run()).toBe(0);
  });
});

describe('anonymisation anticipée (D4)', () => {
  it('quel que soit le délai, avec la révision ; déjà anonymisée : inchangée', async () => {
    const t = await setup();
    const r = await read(t.persistence, 'recent');
    await expect(t.privacy.anonymizeNow('recent', 9)).rejects.toEqual(
      problem(412, 'PRECONDITION_FAILED'),
    );
    await expect(t.privacy.anonymizeNow('absent', 1)).rejects.toEqual(problem(404, 'NOT_FOUND'));
    const done = await t.privacy.anonymizeNow('recent', r.revision);
    expect(done).toEqual({ version: r.revision + 1, reservation: anonymizeBooking(r.booking) });
    expect(await t.privacy.anonymizeNow('recent', done.version)).toEqual(done);
  });

  it('maintenance : 503 ; stockage non initialisé : 503 ; conflit : 409', async () => {
    const t = await setup();
    vi.spyOn(t.persistence.planning, 'commit').mockRejectedValueOnce(new ScheduleConflictError());
    await expect(t.privacy.anonymizeNow('recent', 1)).rejects.toEqual(
      problem(409, 'CONCURRENT_MODIFICATION'),
    );
    vi.spyOn(t.persistence.planning, 'commit').mockRejectedValueOnce(new Error('panne'));
    await expect(t.privacy.anonymizeNow('recent', 1)).rejects.toThrow('panne');
    const s = await t.persistence.configuration.read();
    await t.persistence.configuration.writeSystem(
      { ...s.system, maintenance: { reason: 'restore', since: 'x' } },
      s,
    );
    await expect(t.privacy.anonymizeNow('recent', 1)).rejects.toEqual(problem(503, 'MAINTENANCE'));
    const fresh = privacyService(createPersistence({ kind: 'memory' }), t.logger);
    await expect(fresh.anonymizeNow('x', 1)).rejects.toEqual(problem(503, 'SERVICE_UNAVAILABLE'));
    vi.spyOn(t.persistence.configuration, 'read').mockRejectedValueOnce(new Error('autre'));
    await expect(t.privacy.anonymizeNow('x', 1)).rejects.toThrow('autre');
  });
});

describe('anonymisation après une restauration', () => {
  it('les données personnelles ne réapparaissent jamais au-delà du délai', async () => {
    const t = await setup();
    const backups = backupService(t.persistence, t.logger, t.clock);
    const restore = restoreService(t.persistence, backups, t.logger, {
      now: t.clock,
      anonymize: () => t.privacy.run({ duringRestore: true }),
    });
    // Sauvegarde prise avant l'anonymisation (noms présents), puis anonymisation, puis restauration.
    const saved = await backups.manual();
    expect(await t.privacy.run()).toBe(1);
    await restore.restoreStored(saved.id, { sha256: saved.sha256, acceptWarnings: false });
    const old = await read(t.persistence, 'old');
    expect(old.booking.name).toBe(ANONYMIZED_NAME);
    expect(old.anonymizedAt).toBeDefined();
    expect((await read(t.persistence, 'recent')).booking.name).toBe('Marie Martin');
    // Date d'anonymisation conservée par les sauvegardes suivantes.
    const next = await backups.manual();
    const analysis = analyzeBackup(await backups.content(next.id));
    expect(Object.keys(analysis.content!.anonymized)).toEqual(['old']);
    expect(t.lines.find((l) => l.message === 'restore_succeeded')).toMatchObject({ anonymized: 1 });
  });
});

describe('anonymisation anticipée : point d’accès', () => {
  const OWNER = '11111111-2222-4333-8444-555555555555';
  const config = loadConfig({
    NODE_ENV: 'test',
    AUTH_MODE: 'local',
    LOCAL_USER_OBJECT_ID: OWNER,
    ALLOWED_USER_OBJECT_IDS: OWNER,
  });
  const headers = { Origin: 'http://localhost:5173', [CLIENT_HEADER]: '1' };

  it('If-Match exigé, ETag renvoyé, tracé ; stockage non initialisé : 503', async () => {
    const t = await setup();
    const app = createApp({ config, logger: t.logger, persistence: t.persistence });
    await request(app).post('/api/v1/reservations/recent/anonymize').set(headers).expect(428);
    const res = await request(app)
      .post('/api/v1/reservations/recent/anonymize')
      .set(headers)
      .set('If-Match', '"1"')
      .expect(200);
    expect(res.headers.etag).toBe('"2"');
    expect(res.body).toMatchObject({
      version: 2,
      warnings: [],
      reservation: { name: ANONYMIZED_NAME },
    });
    expect(t.lines.filter((l) => l.message === 'traceability').at(-1)).toMatchObject({
      operation: 'reservation.anonymize',
      resourceId: 'recent',
    });
    await request(app)
      .post(`/api/v1/reservations/${'x'.repeat(65)}/anonymize`)
      .set(headers)
      .set('If-Match', '"1"')
      .expect(404);
    const fresh = createPersistence({ kind: 'memory' });
    const routerOnly = express()
      .use(privacyRouter(privacyService(fresh, t.logger), fresh, t.logger))
      .use(errorHandler(t.logger));
    await request(routerOnly)
      .post('/reservations/recent/anonymize')
      .set('If-Match', '"1"')
      .expect(503);
  });
});
