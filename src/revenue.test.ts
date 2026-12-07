import { describe, expect, it } from 'vitest';
import { seed, type Booking } from './domain';
import { computeStay, type BookingPricing, type Payment } from './finance';
import { defaultBookingPricing } from './pricingForm';
import { defaults } from './settings';
import {
  allTimeSummary,
  annualEvolution,
  daysInYear,
  incompleteCount,
  monthlyActivity,
  monthlyAverage,
  monthlyCollections,
  monthlyValues,
  platformBreakdown,
  platformComparison,
  ratio,
  relativeChange,
  revenueYears,
  total,
  yearIndicators,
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

describe('indicateurs de l’année (V0.2.9.6, I1 à I4)', () => {
  const airbnbNet = computeStay(airbnb, airbnb.pricing!).netCents ?? 0;
  const ind = yearIndicators(all, 2026, null, '2026-12-31');

  it('compte les nuits du calendrier (365 ou 366) et les nuits réservées sans doublon', () => {
    expect([daysInYear(2026), daysInYear(2028)]).toEqual([365, 366]);
    // 2 nuits (newYear) + 2 nuits sans tarification + 3 nuits Airbnb.
    expect([ind.availableNights, ind.bookedNights]).toEqual([365, 7]);
    expect(ind.occupancy).toBeCloseTo(7 / 365);
    const twin = booking({ start: '2026-12-30', end: '2027-01-01', id: 'jumeau' });
    expect(yearIndicators([newYear, twin], 2026, null, '2026-01-01').bookedNights).toBe(2);
  });

  it('calcule prix moyen, RevPAR et revenu net par séjour à l’arrivée', () => {
    // Nuitées remisées : 200 € (newYear 2026) + 3 × 111,11 € (Airbnb) = 533,33 € sur 5 nuits.
    expect(ind.adrCents).toBe(10667);
    expect(ind.revparCents).toBe(146);
    // newYear compte entièrement (3 nuits, 300 €) : arrivé en 2026.
    expect(ind.netPerStayCents).toBe(Math.round((30000 + airbnbNet) / 2));
    expect(yearIndicators(all, 2027, null, '2026-12-31').netPerStayCents).toBeNull();
  });

  it('isole les revenus futurs, l’encaissé et les réservations incomplètes', () => {
    expect([ind.futureNetCents, ind.futureStays]).toEqual([10000, 1]);
    expect(ind.receivedCents).toBe(41500);
    expect(ind.incomplete).toBe(1);
    expect(ind.netCents).toBe(20000 + airbnbNet);
  });

  it('renvoie « — » (null) sans dénominateur', () => {
    const empty = yearIndicators([], 2030, null, '2026-12-31');
    expect([empty.adrCents, empty.netPerStayCents, empty.revparCents]).toEqual([null, null, 0]);
    expect(ratio(5, 0)).toBeNull();
    expect([ratio(3, 2), ratio(-3, 2)]).toEqual([2, -2]);
  });
});

describe('évolution vs année précédente (I2)', () => {
  it('compare en relatif et renvoie « — » si l’année précédente est vide', () => {
    expect(relativeChange(110, 100)).toBeCloseTo(0.1);
    expect(relativeChange(90, -100)).toBeCloseTo(1.9);
    expect(relativeChange(100, 0)).toBeNull();
    expect(relativeChange(null, 100)).toBeNull();
  });
});

describe('comparaison des plateformes (I5)', () => {
  const airbnbNet = computeStay(airbnb, airbnb.pricing!).netCents ?? 0;
  const { rows, total } = platformComparison(all, 2026, [
    'Airbnb',
    'Booking',
    'Direct',
    'Ancienne',
  ]);

  it('détaille chaque plateforme, y compris sans activité, triée par revenu net', () => {
    expect(rows.map((r) => r.platform)).toEqual(
      airbnbNet > 20000
        ? ['Airbnb', 'Direct', 'Ancienne', 'Booking']
        : ['Direct', 'Airbnb', 'Ancienne', 'Booking'],
    );
    const direct = rows.find((r) => r.platform === 'Direct')!;
    expect(direct).toMatchObject({
      stays: 1,
      nights: 2,
      netCents: 20000,
      netPerStayCents: 30000,
      netPerNightCents: 10000,
    });
    const unpricedRow = rows.find((r) => r.platform === 'Booking')!;
    expect(unpricedRow).toMatchObject({
      stays: 1,
      nights: 2,
      netCents: 0,
      netPerStayCents: null,
      netPerNightCents: null,
    });
    expect(rows.find((r) => r.platform === 'Ancienne')).toMatchObject({
      stays: 0,
      nights: 0,
      netPerStayCents: null,
    });
  });

  it('donne un total égal aux indicateurs de l’année', () => {
    const ind = yearIndicators(all, 2026, null, '2026-12-31');
    expect([total.grossCents, total.commissionCents, total.netCents]).toEqual([
      ind.grossCents,
      ind.commissionCents,
      ind.netCents,
    ]);
    expect([total.stays, total.nights]).toEqual([3, 7]);
  });

  it('ajoute une plateforme absente de la liste si elle a des réservations', () => {
    const other = booking({ platform: 'Supprimée', start: '2026-05-01', end: '2026-05-03' });
    expect(platformComparison([other], 2026, []).rows.map((r) => r.platform)).toEqual([
      'Supprimée',
    ]);
  });
});
