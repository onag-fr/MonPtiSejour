/**
 * Revenus servis par l'API (V0.3.5.0, AB07) : parité exacte, au centime, avec les fonctions de
 * `shared/revenue.ts` appelées directement sur les mêmes réservations ; suivi des versements
 * désactivé (E1) ; points d'accès.
 */
import type { Booking } from '@monptisejour/shared/domain';
import {
  allTimeSummary,
  annualEvolution,
  incompleteCount,
  monthlyActivity,
  monthlyAverage,
  monthlyCollections,
  platformBreakdown,
  platformComparison,
  revenueYears,
  total,
  yearIndicators,
} from '@monptisejour/shared/revenue';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { loadConfig } from '../config';
import { CONFIGURATION_PARTITION } from '../configuration/entities';
import { ConfigurationRepository } from '../configuration/repository';
import {
  RevenueDetailsSchema,
  RevenueMonthlySchema,
  RevenuePlatformsSchema,
  RevenueSummarySchema,
} from '../contracts';
import { PRINCIPAL_ID_HEADER } from '../identity';
import { createLogger } from '../logger';
import { createPersistence } from '../persistence';
import { PLANNING_PARTITION, PlanningRepository } from '../planning/repository';
import type { HttpProblem } from '../problem';
import { MemoryPartition } from '../storage/memoryPartition';
import { booking, pricing, realRates, RULES_2026 } from '../testing/reservations';
import { RevenueService } from './service';

// Jeudi 17 décembre 2026, 9 h à Paris.
const NOW = new Date('2026-12-17T08:00:00.000Z');
const TODAY = '2026-12-17';
const problem = (status: number, code: string) =>
  expect.objectContaining({ status, code }) as unknown as HttpProblem;
const pay = (id: string, date: string, amountCents: number, taxCents = 0, label = '') => ({
  id,
  date,
  amountCents,
  taxCents,
  label,
});

/** Réservations fictives couvrant les cas des revenus (réservations réelles anonymisées). */
const BOOKINGS: Booking[] = [
  booking('airbnb', {
    start: '2026-11-27',
    end: '2026-11-29',
    pricing: pricing({ ...realRates, commissionRateBp: 1550, commissionVatBp: 2000 }),
    payments: [pay('p1', '2026-12-01', 20154)],
  }),
  booking('booking', {
    platform: 'Booking',
    start: '2026-12-29',
    end: '2027-01-02',
    adults: 2,
    children: 3,
    pricing: pricing({
      ...realRates,
      taxStatus: 'auto',
      taxRules: RULES_2026,
      taxCollector: 'host',
    }),
    payments: [pay('p2', '2026-12-20', 30000, 391), pay('p3', '2027-01-05', -5000, 0, 'Geste')],
  }),
  booking('direct', {
    platform: 'Direct',
    start: '2027-03-01',
    end: '2027-03-04',
    pricing: pricing(),
  }),
  booking('incomplete', { platform: 'Direct', start: '2026-08-01', end: '2026-08-03' }),
  booking('ancienne', {
    platform: 'ancienne',
    start: '2026-07-10',
    end: '2026-07-13',
    pricing: pricing(),
  }),
];

async function setup(track = true) {
  const configuration = new ConfigurationRepository(new MemoryPartition(CONFIGURATION_PARTITION));
  const planning = new PlanningRepository(new MemoryPartition(PLANNING_PARTITION));
  await configuration.initialize('x');
  await planning.initialize('x');
  // Plateforme supprimée (logiquement) ayant de l'historique, suivi des versements.
  let s = await configuration.read();
  await configuration.commit({
    base: s,
    settings: { ...s.settings, trackPayments: track },
    platforms: [
      {
        record: {
          ...s.platforms[0],
          id: 'ancienne',
          name: 'Ancienne',
          state: 'deleted',
          position: 9,
        },
        create: true,
      },
    ],
    updatedAt: 'x',
  });
  for (const b of BOOKINGS) {
    const p = await planning.read();
    await planning.commit({
      base: p,
      put: { record: { booking: b, revision: 1, createdAt: 'x', updatedAt: 'x' } },
      updatedAt: 'x',
    });
  }
  s = await configuration.read();
  return {
    service: new RevenueService({ configuration, planning, now: () => NOW }),
    configuration,
  };
}

describe('parité avec shared/revenue.ts', () => {
  it('synthèse : cartes, indicateurs, répartition, années, toutes années', async () => {
    const { service } = await setup();
    for (const platform of [null, 'Booking'] as const) {
      const got = await service.summary({ year: 2026, platformId: platform ?? undefined });
      const activity = monthlyActivity(BOOKINGS, 2026, platform);
      const all = allTimeSummary(BOOKINGS, TODAY, platform);
      expect(got).toEqual({
        year: 2026,
        platformId: platform,
        mode: 'activity',
        trackPayments: true,
        years: revenueYears(BOOKINGS, 2026),
        totals: {
          netCents: total(activity.map((m) => m.netCents)),
          grossCents: total(activity.map((m) => m.grossCents)),
          commissionCents: total(activity.map((m) => m.commissionCents)),
          receivedCents: total(monthlyCollections(BOOKINGS, 2026, platform)),
        },
        indicators: {
          current: yearIndicators(BOOKINGS, 2026, platform, TODAY),
          previous: yearIndicators(BOOKINGS, 2025, platform, TODAY),
        },
        breakdown: platformBreakdown(BOOKINGS, 2026, 'activity'),
        incomplete: incompleteCount(BOOKINGS, 2026, platform),
        allTime: {
          receivedCents: all.receivedCents,
          remainingCents: all.remainingCents,
          overpaidCents: all.overpaidCents,
        },
      });
    }
    // Repères : revenu net Airbnb réel, réservation sans tarification signalée.
    const s = await service.summary({ year: 2026, platformId: 'Airbnb' });
    expect(s.totals.netCents).toBe(20154);
    expect((await service.summary({ year: 2026 })).incomplete).toBe(1);
  });

  it('mois : activité, encaissements, valeurs du mode, total et moyenne', async () => {
    const { service } = await setup();
    for (const mode of ['activity', 'collections'] as const) {
      const got = await service.monthly({ year: 2026, mode });
      const activity = monthlyActivity(BOOKINGS, 2026, null);
      const collections = monthlyCollections(BOOKINGS, 2026, null);
      const values = mode === 'activity' ? activity.map((m) => m.netCents) : collections;
      expect(got).toEqual({
        year: 2026,
        platformId: null,
        mode,
        trackPayments: true,
        activity,
        collections,
        values,
        totalCents: total(values),
        monthlyAverageCents: monthlyAverage(total(values)),
      });
    }
  });

  it('détail : toutes années et évolution annuelle (année ignorée)', async () => {
    const { service } = await setup();
    for (const mode of ['activity', 'collections'] as const)
      expect(await service.details({ year: 1999 + 1, mode })).toEqual({
        platformId: null,
        mode,
        trackPayments: true,
        allTime: allTimeSummary(BOOKINGS, TODAY, null),
        evolution: annualEvolution(BOOKINGS, TODAY, null, mode),
      });
  });

  it('plateformes : actives et supprimées avec historique (filtre de plateforme ignoré)', async () => {
    const { service } = await setup();
    const got = await service.platforms({ year: 2026, platformId: 'Airbnb' });
    expect(got).toEqual({
      year: 2026,
      ...platformComparison(BOOKINGS, 2026, ['Airbnb', 'Booking', 'Direct', 'ancienne']),
      incomplete: incompleteCount(BOOKINGS, 2026, null),
    });
    expect(got.incomplete).toBe(1);
    expect(got.rows.map((r) => r.platform)).toContain('ancienne');
  });

  it('année par défaut : année en cours à l’heure de l’hébergement', async () => {
    const { service } = await setup();
    expect((await service.monthly({})).year).toBe(2026);
  });

  it('sans horloge fournie : heure réelle', async () => {
    const { configuration } = await setup();
    const planning = new PlanningRepository(new MemoryPartition(PLANNING_PARTITION));
    await planning.initialize('x');
    const real = new RevenueService({ configuration, planning });
    expect((await real.monthly({})).year).toBe(new Date().getUTCFullYear());
  });
});

describe('suivi des versements désactivé (E1)', () => {
  it('champs d’encaissement absents ; mode Encaissements refusé', async () => {
    const { service } = await setup(false);
    const s = await service.summary({ year: 2026 });
    expect(s.trackPayments).toBe(false);
    expect('receivedCents' in s.totals || 'allTime' in s).toBe(false);
    expect('receivedCents' in s.indicators.current).toBe(false);
    const m = await service.monthly({ year: 2026 });
    expect('collections' in m).toBe(false);
    const d = await service.details({});
    expect(Object.keys(d.allTime)).toEqual(['realized', 'future']);
    await expect(service.monthly({ mode: 'collections' })).rejects.toEqual(
      problem(409, 'PAYMENT_TRACKING_DISABLED'),
    );
  });
});

describe('revenus : points d’accès', () => {
  const OWNER = '11111111-2222-4333-8444-555555555555';
  const read = { [PRINCIPAL_ID_HEADER]: OWNER };
  const app = (initialized: boolean) => {
    const persistence = createPersistence({ kind: 'memory' });
    const a = createApp({
      config: loadConfig({
        NODE_ENV: 'test',
        AUTH_MODE: 'easyauth',
        ALLOWED_USER_OBJECT_IDS: OWNER,
        PUBLIC_ORIGIN: 'https://x.example',
      }),
      logger: createLogger('error', () => {}),
      persistence,
    });
    return { a, ready: initialized ? persistence.initialize() : Promise.resolve() };
  };

  it('quatre points d’accès, réponses conformes aux contrats, sans cache', async () => {
    const { a, ready } = app(true);
    await ready;
    for (const [path, schema] of [
      ['summary', RevenueSummarySchema],
      ['monthly', RevenueMonthlySchema],
      ['details', RevenueDetailsSchema],
      ['platforms', RevenuePlatformsSchema],
    ] as const) {
      const res = await request(a).get(`/api/v1/revenues/${path}?year=2026`).set(read);
      expect([path, res.status, res.headers['cache-control']]).toEqual([path, 200, 'no-store']);
      schema.parse(res.body);
    }
    // Suivi des versements désactivé par défaut (E1) : mode Encaissements refusé.
    const refused = await request(a).get('/api/v1/revenues/monthly?mode=collections').set(read);
    expect([refused.status, refused.body.code]).toEqual([409, 'PAYMENT_TRACKING_DISABLED']);
  });

  it.each(['year=abc', 'year=1999', 'mode=autre', 'inconnu=1', 'platformId=a%2Fb'])(
    'filtre invalide (%s) : 400 INVALID_QUERY',
    async (query) => {
      const { a, ready } = app(true);
      await ready;
      const res = await request(a).get(`/api/v1/revenues/summary?${query}`).set(read);
      expect([res.status, res.body.code]).toEqual([400, 'INVALID_QUERY']);
    },
  );

  it('sans identité : 401 ; stockage non initialisé : 503', async () => {
    const { a } = app(false);
    expect((await request(a).get('/api/v1/revenues/summary')).status).toBe(401);
    const res = await request(a).get('/api/v1/revenues/summary').set(read);
    expect([res.status, res.body.code]).toEqual([503, 'SERVICE_UNAVAILABLE']);
  });

  it('service : stockage non initialisé : 503', async () => {
    const service = new RevenueService({
      configuration: new ConfigurationRepository(new MemoryPartition(CONFIGURATION_PARTITION)),
      planning: new PlanningRepository(new MemoryPartition(PLANNING_PARTITION)),
    });
    await expect(service.summary({})).rejects.toEqual(problem(503, 'SERVICE_UNAVAILABLE'));
  });
});
