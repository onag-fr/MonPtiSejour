import { describe, expect, it } from 'vitest';
import { seed } from './domain';
import { incompleteCount, monthlyActivity, platformComparison } from './revenue';
import {
  type RevenueInput,
  revenueDetails,
  revenueMonthly,
  revenuePlatforms,
  revenueSummary,
} from './revenueReports';

const input = (o: Partial<RevenueInput> = {}): RevenueInput => ({
  bookings: structuredClone(seed),
  trackPayments: false,
  today: '2026-12-03',
  year: 2026,
  platform: null,
  mode: 'activity',
  platforms: [
    { id: 'Airbnb', active: true },
    { id: 'Booking', active: true },
    { id: 'Direct', active: false },
    { id: 'Inutilisée', active: false },
  ],
  ...o,
});

describe('réponses des revenus (V0.4.4.0, communes à l’API et au mode local)', () => {
  it('suivi des versements désactivé : aucun champ d’encaissement', () => {
    const summary = revenueSummary(input());
    expect(summary.totals).not.toHaveProperty('receivedCents');
    expect(summary.indicators.current).not.toHaveProperty('receivedCents');
    expect(summary).not.toHaveProperty('allTime');
    expect(revenueMonthly(input())).not.toHaveProperty('collections');
    expect(revenueDetails(input()).allTime).not.toHaveProperty('receivedCents');
    // Mode Encaissements sans suivi (refusé par l'API) : valeurs de l'activité.
    expect(revenueMonthly(input({ mode: 'collections' })).values).toEqual(
      monthlyActivity(seed, 2026, null).map((m) => m.netCents),
    );
  });

  it('suivi activé, mode Encaissements : encaissements présents et utilisés', () => {
    const i = input({ trackPayments: true, mode: 'collections' });
    const m = revenueMonthly(i);
    expect(m.values).toEqual(m.collections);
    expect(m.monthlyAverageCents).toBe(Math.round(m.totalCents / 12));
    expect(revenueSummary(i)).toHaveProperty('allTime.remainingCents');
    expect(revenueDetails(i).allTime).toHaveProperty('overpaidCents');
  });

  it('plateformes : actives, et inactives seulement avec des réservations ; incomplètes', () => {
    const used = new Set(seed.map((b) => b.platform));
    const listed = ['Airbnb', 'Booking', 'Direct', 'Inutilisée'].filter(
      (p, k) => k < 2 || used.has(p),
    );
    const got = revenuePlatforms(input({ platform: 'Airbnb' }));
    expect(got).toEqual({
      year: 2026,
      ...platformComparison(seed, 2026, listed),
      incomplete: incompleteCount(seed, 2026, null),
    });
    expect(got.rows.map((r) => r.platform)).not.toContain('Inutilisée');
  });
});
