import { describe, expect, it } from 'vitest';
import {
  defaultBookingPricing,
  hasManualValues,
  reapplyCurrentRates,
  settingsValue,
  syncPricing,
} from './pricingForm';
import { defaults, type Settings } from './settings';
import { computeStay } from './finance';

const S: Settings = defaults; // Airbnb 15,5 % ; Booking 15 % ; Direct 0 % et collecteur hébergeur.
const stay = { start: '2026-12-10', end: '2026-12-13' };

describe('pré-remplissage (A6)', () => {
  it('reprend les tarifs des paramètres et le taux de la plateforme', () => {
    const p = defaultBookingPricing(S, 'Booking');
    expect(p).toMatchObject({
      mode: 'auto',
      weekdayRateCents: 12900,
      weekendRateCents: 14900,
      cleaningCents: 7000,
      commissionRateBp: 1500,
      commissionVatBp: 2000,
      // Taxe calculée par défaut avec les règles des paramètres (V0.2.9.3).
      taxStatus: 'auto',
      taxCollector: null,
    });
    // 497 € − 74,55 € de commission − 14,91 € de TVA sur commission (A14).
    expect(computeStay(stay, p).netCents).toBe(40754);
    expect(defaultBookingPricing(S, 'Direct').taxCollector).toBe('host');
  });

  it('laisse le taux non renseigné sans plateforme connue', () => {
    expect(defaultBookingPricing(S, '').commissionRateBp).toBeNull();
    expect(defaultBookingPricing(S, 'inconnue').taxCollector).toBeNull();
  });
});

describe('changement de plateforme ou de dates (A5)', () => {
  it('fait suivre les valeurs calculées à la nouvelle plateforme', () => {
    const { pricing, review } = syncPricing(
      defaultBookingPricing(S, 'Booking'),
      { platformFrom: 'Booking', platformTo: 'Direct', datesChanged: false },
      S,
    );
    expect([pricing.commissionRateBp, pricing.commissionVatBp, pricing.taxCollector]).toEqual([
      0,
      0,
      'host',
    ]);
    expect(review).toEqual([]);
  });

  it('conserve les valeurs saisies et les signale à vérifier', () => {
    const p = {
      ...defaultBookingPricing(S, 'Booking'),
      commissionRateBp: 1200,
      commissionRateSource: 'manual' as const,
      commissionCents: 6000,
      commissionSource: 'manual' as const,
      taxCollector: 'host' as const,
    };
    const { pricing, review } = syncPricing(
      p,
      { platformFrom: 'Booking', platformTo: 'Airbnb', datesChanged: false },
      S,
    );
    expect([pricing.commissionRateBp, pricing.commissionCents, pricing.taxCollector]).toEqual([
      1200,
      6000,
      'host',
    ]);
    expect(review).toEqual(['commission', 'taxe de séjour']);
  });

  it('recompte les nuits sans changer l’instantané et signale les montants saisis', () => {
    const auto = defaultBookingPricing(S, 'Booking');
    expect(
      syncPricing(auto, { platformFrom: 'Booking', platformTo: 'Booking', datesChanged: true }, S),
    ).toEqual({
      pricing: auto,
      review: [],
    });
    const manual = {
      ...auto,
      weekendRateCents: 17900,
      weekendRateSource: 'manual' as const,
      commissionSource: 'manual' as const,
      commissionCents: 5000,
      taxStatus: 'amount' as const,
      taxCents: 1000,
    };
    expect(
      syncPricing(manual, { platformFrom: 'Booking', platformTo: 'Booking', datesChanged: true }, S)
        .review,
    ).toEqual(['tarifs des nuits', 'commission', 'taxe de séjour']);
    const actual = { ...auto, mode: 'actual' as const, actualNightsCents: 40000 };
    expect(
      syncPricing(actual, { platformFrom: 'Booking', platformTo: 'Booking', datesChanged: true }, S)
        .review,
    ).toEqual(['montant des nuitées']);
  });

  it('ne double pas un signalement quand plateforme et dates changent ensemble', () => {
    const p = {
      ...defaultBookingPricing(S, 'Booking'),
      commissionSource: 'manual' as const,
      commissionCents: 1,
    };
    expect(
      syncPricing(p, { platformFrom: 'Booking', platformTo: 'Airbnb', datesChanged: true }, S)
        .review,
    ).toEqual(['commission']);
  });
});

describe('réapplication des tarifs actuels', () => {
  it('remet les valeurs calculées et conserve mode, remise, prestations et taxe', () => {
    const edited = {
      ...defaultBookingPricing(S, 'Booking'),
      weekdayRateCents: 9900,
      weekdayRateSource: 'manual' as const,
      cleaningCents: 0,
      cleaningSource: 'manual' as const,
      commissionSource: 'manual' as const,
      commissionCents: 1,
      discountKind: 'percent' as const,
      discountValue: 1000,
      extrasCents: 2500,
      taxStatus: 'amount' as const,
      taxCents: 1518,
    };
    expect(hasManualValues(edited)).toBe(true);
    const back = reapplyCurrentRates(edited, S, 'Airbnb');
    expect(back).toMatchObject({
      weekdayRateCents: 12900,
      cleaningCents: 7000,
      commissionRateBp: 1550,
      commissionSource: 'auto',
      commissionCents: null,
      discountValue: 1000,
      extrasCents: 2500,
      taxCents: 1518,
    });
    expect(hasManualValues(back)).toBe(false);
  });

  it('fournit la valeur des paramètres pour un retour individuel', () => {
    expect(settingsValue('weekendRateCents', S, 'Booking')).toBe(14900);
    expect(settingsValue('commissionRateBp', S, 'Airbnb')).toBe(1550);
    expect(settingsValue('commissionRateBp', S, '')).toBeNull();
    expect(settingsValue('commissionVatBp', S, 'Booking')).toBe(2000);
  });

  it('conserve un taux de TVA saisi lors d’un changement de plateforme et le signale', () => {
    const p = {
      ...defaultBookingPricing(S, 'Booking'),
      commissionVatBp: 0,
      commissionVatSource: 'manual' as const,
    };
    expect(hasManualValues(p)).toBe(true);
    const { pricing, review } = syncPricing(
      p,
      { platformFrom: 'Booking', platformTo: 'Direct', datesChanged: false },
      S,
    );
    expect([pricing.commissionVatBp, review]).toEqual([0, ['TVA sur commission']]);
    expect(reapplyCurrentRates(p, S, 'Airbnb')).toMatchObject({
      commissionVatBp: 2000,
      commissionVatSource: 'auto',
    });
  });
});

describe('TVA sur commission saisie (V0.2.9.2)', () => {
  it('signale un montant de TVA saisi après un changement de dates', () => {
    const p = {
      ...defaultBookingPricing(S, 'Booking'),
      commissionVatAmountSource: 'manual' as const,
      commissionVatCents: 1500,
    };
    expect(hasManualValues(p)).toBe(true);
    expect(
      syncPricing(p, { platformFrom: 'Booking', platformTo: 'Booking', datesChanged: true }, S)
        .review,
    ).toEqual(['TVA sur commission']);
    expect(reapplyCurrentRates(p, S, 'Booking')).toMatchObject({
      commissionVatCents: null,
      commissionVatAmountSource: 'auto',
    });
  });

  it('plateforme inconnue : taux de TVA non renseigné', () => {
    const { pricing } = syncPricing(
      defaultBookingPricing(S, 'Booking'),
      { platformFrom: 'Booking', platformTo: 'inconnue', datesChanged: false },
      S,
    );
    expect([pricing.commissionRateBp, pricing.commissionVatBp, pricing.taxCollector]).toEqual([
      null,
      null,
      null,
    ]);
  });
});

describe('historique et montants réels (V0.2.9.3)', () => {
  it('pré-remplit la taxe calculée avec un instantané des règles', () => {
    const p = defaultBookingPricing(S, 'Booking');
    expect([p.taxStatus, p.taxRules, p.taxExemptCount, p.commissionTtcSource]).toEqual([
      'auto',
      S.touristTaxRules,
      null,
      'auto',
    ]);
    expect(p.taxRules).not.toBe(S.touristTaxRules);
    expect(defaultBookingPricing({ ...S, touristTaxRules: [] }, 'Booking')).toMatchObject({
      taxStatus: 'unknown',
      taxRules: null,
    });
  });

  it('une modification des paramètres ne change pas une réservation existante', () => {
    const booking = { start: '2026-12-29', end: '2026-12-31', adults: 2, children: 3, babies: 0 };
    const p = {
      ...defaultBookingPricing(S, 'Booking'),
      weekdayRateCents: 11100,
      discountKind: 'percent' as const,
      discountValue: 2000,
    };
    const before = computeStay(booking, p);
    const changed: Settings = {
      ...S,
      pricing: { ...S.pricing, weekdayNightCents: 20000 },
      platforms: S.platforms.map((x) => ({ ...x, commissionRateBp: 2500, commissionVatBp: 0 })),
      touristTaxRules: [{ year: 2026, communalRateBp: 1000, surchargeBp: 0, capCents: 100 }],
    };
    // La réservation garde son instantané : mêmes montants, taxe 3,91 €.
    expect(computeStay(booking, p)).toEqual(before);
    expect(before.taxCents).toBe(391);
    // Seule une action explicite réapplique les règles actuelles.
    expect(reapplyCurrentRates(p, changed, 'Booking').taxRules).toEqual(changed.touristTaxRules);
  });

  it('conserve une commission réelle TTC lors d’une modification et la signale', () => {
    const p = {
      ...defaultBookingPricing(S, 'Airbnb'),
      commissionTtcSource: 'manual' as const,
      commissionTtcCents: 4606,
    };
    expect(hasManualValues(p)).toBe(true);
    const dates = syncPricing(
      p,
      { platformFrom: 'Airbnb', platformTo: 'Airbnb', datesChanged: true },
      S,
    );
    expect([dates.pricing.commissionTtcCents, dates.review]).toEqual([4606, ['commission']]);
    const platform = syncPricing(
      p,
      { platformFrom: 'Airbnb', platformTo: 'Booking', datesChanged: false },
      S,
    );
    expect([platform.pricing.commissionTtcCents, platform.review]).toEqual([4606, ['commission']]);
    // Réapplication (après confirmation dans l'interface) : retour au calcul.
    expect(reapplyCurrentRates(p, S, 'Airbnb')).toMatchObject({
      commissionTtcSource: 'auto',
      commissionTtcCents: null,
    });
  });

  it('réapplication sans taxe calculée : règles inchangées', () => {
    const p = {
      ...defaultBookingPricing(S, 'Booking'),
      taxStatus: 'amount' as const,
      taxCents: 391,
      taxRules: null,
    };
    expect(reapplyCurrentRates(p, S, 'Booking')).toMatchObject({
      taxStatus: 'amount',
      taxCents: 391,
      taxRules: null,
    });
  });
});
