import { describe, expect, it } from 'vitest';
import { seed, type Booking } from './domain';
import { computeStay, type BookingPricing, type Payment } from './finance';
import { defaultBookingPricing } from './pricingForm';
import { defaults } from './settings';
import {
  allTimeSummary,
  annualEvolution,
  incompleteCount,
  monthlyActivity,
  monthlyAverage,
  monthlyCollections,
  monthlyValues,
  platformBreakdown,
  revenueYears,
  total,
} from './revenue';

// Données fictives : 100 € par nuit, sans ménage, commission ni taxe (revenu net = 100 € / nuit).
const flat: BookingPricing = {
  ...defaultBookingPricing(defaults, 'Direct'),
  weekdayRateCents: 10000,
  weekendRateCents: 10000,
  cleaningCents: 0,
  commissionRateBp: 0,
  commissionVatBp: 0,
  taxStatus: 'none',
};
let n = 0;
const booking = (o: Partial<Booking>): Booking => ({
  ...seed[0],
  id: 'b' + ++n,
  platform: 'Direct',
  pricing: flat,
  payments: [],
  ...o,
});
const pay = (date: string, amountCents: number, taxCents = 0): Payment => ({
  id: 'p' + ++n,
  date,
  amountCents,
  taxCents,
  label: amountCents < 0 ? 'Remboursement' : '',
});

// Séjour à cheval sur deux années : nuits des 30 et 31 décembre 2026 et du 1er janvier 2027.
const newYear = booking({ start: '2026-12-30', end: '2027-01-02' });
const airbnb = booking({
  platform: 'Airbnb',
  start: '2026-11-29',
  end: '2026-12-02',
  pricing: {
    ...defaultBookingPricing(defaults, 'Airbnb'),
    weekdayRateCents: 11111,
    taxStatus: 'none',
  },
  payments: [pay('2026-11-20', 20000), pay('2026-12-05', 15000, 500), pay('2027-01-10', -3000)],
});
const unpriced = booking({
  platform: 'Booking',
  start: '2026-12-10',
  end: '2026-12-12',
  pricing: undefined,
  payments: [pay('2026-12-12', 7000)],
});
const all = [newYear, airbnb, unpriced];

describe('activité (A11, R5)', () => {
  it('affecte chaque nuit à son mois, y compris à cheval sur deux années', () => {
    expect(monthlyActivity([newYear], 2026, null)[11].netCents).toBe(20000);
    expect(monthlyActivity([newYear], 2027, null)[0].netCents).toBe(10000);
    expect(total(monthlyValues([newYear], 2026, null, 'activity'))).toBe(20000);
  });

  it('conserve chaque centime entre les mois et le total du séjour', () => {
    const net = computeStay(airbnb, airbnb.pricing!).netCents;
    const months = monthlyActivity([airbnb], 2026, null);
    expect(months[10].netCents + months[11].netCents).toBe(net);
    expect(months.reduce((a, m) => a + m.grossCents, 0)).toBe(
      computeStay(airbnb, airbnb.pricing!).grossCents,
    );
  });

  it('exclut les réservations à tarification incomplète et les compte à part', () => {
    expect(monthlyActivity([unpriced], 2026, null)[11].netCents).toBe(0);
    expect(incompleteCount(all, 2026, null)).toBe(1);
    expect(incompleteCount(all, 2027, null)).toBe(0);
    expect(incompleteCount(all, 2026, 'Airbnb')).toBe(0);
    const noVat = booking({
      start: '2026-06-01',
      end: '2026-06-03',
      pricing: { ...flat, commissionVatBp: null },
    });
    expect(incompleteCount([noVat], 2026, null)).toBe(1);
  });

  it('applique le filtre de plateforme', () => {
    expect(total(monthlyValues(all, 2026, 'Direct', 'activity'))).toBe(20000);
    expect(total(monthlyValues(all, 2026, 'Booking', 'activity'))).toBe(0);
  });
});

describe('encaissements (R5)', () => {
  it('affecte chaque versement à sa date, hors taxe, remboursements déduits', () => {
    const m = monthlyCollections(all, 2026, null);
    expect([m[10], m[11]]).toEqual([20000, 14500 + 7000]);
    expect(monthlyCollections(all, 2027, null)[0]).toBe(-3000);
  });

  it('compte les versements d’une réservation sans tarification', () => {
    expect(total(monthlyValues(all, 2026, 'Booking', 'collections'))).toBe(7000);
  });
});

describe('répartition par plateforme (R4)', () => {
  it('trie les plateformes et ignore les montants nuls', () => {
    const net = computeStay(airbnb, airbnb.pricing!).netCents ?? 0;
    expect(platformBreakdown(all, 2026, 'activity')).toEqual([
      { platform: 'Airbnb', cents: net },
      { platform: 'Direct', cents: 20000 },
    ]);
    expect(platformBreakdown(all, 2026, 'collections').map((x) => x.platform)).toEqual([
      'Airbnb',
      'Booking',
    ]);
    expect(platformBreakdown(all, 2030, 'activity')).toEqual([]);
  });
});

describe('total toutes années (R6)', () => {
  it('sépare réalisé et futur selon la date des nuits', () => {
    const s = allTimeSummary([newYear], '2027-01-01', null);
    expect([s.realized.netCents, s.future.netCents]).toEqual([20000, 10000]);
  });

  it('calcule l’encaissé, le restant et les trop-perçus', () => {
    const paid = booking({
      start: '2026-03-01',
      end: '2026-03-02',
      payments: [pay('2026-03-01', 15000)],
    });
    const s = allTimeSummary([newYear, paid, unpriced], '2027-06-01', null);
    expect(s.receivedCents).toBe(22000);
    expect(s.remainingCents).toBe(30000);
    expect(s.overpaidCents).toBe(5000);
    expect(allTimeSummary(all, '2027-06-01', 'Booking').remainingCents).toBe(0);
  });
});

describe('évolution annuelle (V5) et années proposées', () => {
  it('distingue le réalisé de la prévision', () => {
    expect(annualEvolution([newYear], '2026-12-31', null, 'activity')).toEqual([
      { year: 2026, realizedCents: 10000, futureCents: 10000 },
      { year: 2027, realizedCents: 0, futureCents: 10000 },
    ]);
    expect(annualEvolution(all, '2026-12-31', null, 'collections')).toEqual([
      { year: 2026, realizedCents: 41500, futureCents: 0 },
      { year: 2027, realizedCents: -3000, futureCents: 0 },
    ]);
  });

  it('propose les années d’activité, d’encaissement et l’année en cours', () => {
    expect(revenueYears(all, 2028)).toEqual([2026, 2027, 2028]);
    expect(revenueYears([], 2026)).toEqual([2026]);
  });
});

describe('moyenne mensuelle (R7)', () => {
  it('divise le total annuel par 12 et arrondit au centime', () => {
    expect(monthlyAverage(1234567)).toBe(102881);
    expect(monthlyAverage(18)).toBe(2);
    expect(monthlyAverage(-18)).toBe(-2);
    expect(monthlyAverage(0)).toBe(0);
  });
});
