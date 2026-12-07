import { describe, expect, it } from 'vitest';
import {
  type BookingPricing,
  type Payment,
  type TouristTaxRule,
  computeStay,
  touristTax,
  monthlyShares,
  paymentSummary,
  stayNights,
} from './finance';

/**
 * Tarification automatique aux valeurs initiales indicatives (129 / 149 / 70 €, 15 %), sans TVA
 * sur la commission (0 %) pour isoler les autres règles ; TVA testée séparément.
 */
const pricing = (o: Partial<BookingPricing> = {}): BookingPricing => ({
  mode: 'auto',
  weekdayRateCents: 12900,
  weekdayRateSource: 'auto',
  weekendRateCents: 14900,
  weekendRateSource: 'auto',
  actualNightsCents: null,
  discountKind: 'none',
  discountValue: 0,
  cleaningCents: 7000,
  cleaningSource: 'auto',
  extrasCents: 0,
  otherFeesCents: 0,
  commissionRateBp: 1500,
  commissionRateSource: 'auto',
  commissionCents: null,
  commissionSource: 'auto',
  commissionVatBp: 0,
  commissionVatSource: 'auto',
  commissionVatCents: null,
  commissionVatAmountSource: 'auto',
  commissionTtcCents: null,
  commissionTtcSource: 'auto',
  taxStatus: 'unknown',
  taxCents: null,
  taxCollector: null,
  taxRules: null,
  taxExemptCount: null,
  ...o,
});
// Jeudi 10 décembre 2026 → dimanche 13 : jeudi (semaine), vendredi et samedi (week-end).
const stay = { start: '2026-12-10', end: '2026-12-13' };
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe('nuits facturables', () => {
  it('exclut la date de départ et repère vendredi et samedi', () => {
    expect(stayNights('2026-12-10', '2026-12-13')).toEqual([
      { date: '2026-12-10', weekend: false },
      { date: '2026-12-11', weekend: true },
      { date: '2026-12-12', weekend: true },
    ]);
    expect(stayNights('2026-12-13', '2026-12-13')).toEqual([]);
  });

  it('compte les nuits civiles, y compris aux changements d’heure et de mois', () => {
    expect(stayNights('2026-03-28', '2026-03-30')).toHaveLength(2);
    expect(stayNights('2026-10-24', '2026-10-26')).toHaveLength(2);
    expect(stayNights('2028-02-28', '2028-03-01').map((n) => n.date)).toEqual([
      '2028-02-28',
      '2028-02-29',
    ]);
  });
});

describe('TVA sur la commission (A14)', () => {
  it('déduit la TVA arrondie au centime : 497 € / 74,55 € / 14,91 € / 407,54 €', () => {
    const f = computeStay(stay, pricing({ commissionVatBp: 2000 }));
    expect([f.grossCents, f.commissionCents, f.commissionVatCents, f.netCents]).toEqual([
      49700, 7455, 1491, 40754,
    ]);
    expect(f.missing).toEqual([]);
  });

  it('arrondit au centime le plus proche et s’applique à la commission saisie', () => {
    const vat = (commissionCents: number) =>
      computeStay(
        stay,
        pricing({ commissionVatBp: 2000, commissionSource: 'manual', commissionCents }),
      ).commissionVatCents;
    expect([vat(7703), vat(7701), vat(0)]).toEqual([1541, 1540, 0]);
  });

  it('taux non renseigné : revenu sans TVA, tarification incomplète', () => {
    const f = computeStay(stay, pricing({ commissionVatBp: null }));
    expect(f.commissionVatCents).toBeNull();
    expect(f.netCents).toBe(42245);
    expect(f.missing).toEqual(['TVA sur commission']);
  });

  it('répartit la commission TTC (TVA comprise) par mois sans perte de centime', () => {
    const p = pricing({ commissionVatBp: 2000, otherFeesCents: 333 });
    const s = { start: '2026-12-29', end: '2027-01-03' };
    const shares = monthlyShares(s, p)!;
    const f = computeStay(s, p);
    expect(sum(shares.map((m) => m.commissionCents))).toBe(f.commissionTotalCents);
    expect(sum(shares.map((m) => m.netCents))).toBe(f.netCents);
  });
});

describe('synthèse d’un séjour', () => {
  it('reproduit l’exemple de contrôle de la spécification (§4.1)', () => {
    const f = computeStay(stay, pricing());
    expect([f.weekdayNights, f.weekendNights]).toEqual([1, 2]);
    expect(f.nightsCents).toBe(42700);
    expect(f.grossCents).toBe(49700);
    expect(f.commissionCents).toBe(7455);
    expect(f.netCents).toBe(42245);
    expect(f.missing).toEqual([]);
  });

  it('applique une remise en pourcentage ou en montant aux seules nuitées (A2)', () => {
    const percent = computeStay(stay, pricing({ discountKind: 'percent', discountValue: 1000 }));
    expect(percent.discountCents).toBe(4270);
    expect(percent.nightsCents).toBe(38430);
    expect(percent.grossCents).toBe(45430);
    const amount = computeStay(stay, pricing({ discountKind: 'amount', discountValue: 2000 }));
    expect(amount.nightsCents).toBe(40700);
    const excessive = computeStay(stay, pricing({ discountKind: 'amount', discountValue: 99999 }));
    expect(excessive.nightsCents).toBe(0);
    expect(excessive.warnings[0]).toContain('remise supérieure');
  });

  it('utilise les montants réels sans déduire une seconde fois la remise (A4)', () => {
    const f = computeStay(
      stay,
      pricing({
        mode: 'actual',
        actualNightsCents: 40000,
        discountKind: 'percent',
        discountValue: 1000,
      }),
    );
    expect(f.discountCents).toBe(0);
    expect(f.grossCents).toBe(47000);
  });

  it('calcule la commission sur le chiffre d’affaires ou retient le montant saisi (A3)', () => {
    expect(computeStay(stay, pricing({ extrasCents: 3000 })).commissionCents).toBe(7905);
    const manual = computeStay(
      stay,
      pricing({ commissionSource: 'manual', commissionCents: 7000 }),
    );
    expect(manual.netCents).toBe(42700);
    expect(computeStay(stay, pricing({ commissionRateBp: 0 })).netCents).toBe(49700);
    const fees = computeStay(stay, pricing({ otherFeesCents: 1245 }));
    expect(fees.netCents).toBe(42245 - 1245);
  });

  it('signale les éléments manquants sans produire de revenu fictif', () => {
    expect(computeStay(stay, pricing({ weekendRateCents: null })).missing).toEqual([
      'tarif de nuit en week-end',
    ]);
    const noRate = computeStay(stay, pricing({ commissionRateBp: null }));
    expect(noRate.missing).toEqual(['taux de commission']);
    expect(noRate.netCents).toBeNull();
    expect(computeStay(stay, pricing({ cleaningCents: null })).grossCents).toBeNull();
    expect(computeStay(stay, pricing({ mode: 'actual' })).missing).toContain('montant des nuitées');
    expect(
      computeStay(stay, pricing({ commissionSource: 'manual', commissionCents: null })).missing,
    ).toContain('commission');
    // Séjour uniquement en semaine : le tarif week-end n'est pas requis.
    const weekdays = computeStay(
      { start: '2026-12-13', end: '2026-12-16' },
      pricing({ weekendRateCents: null }),
    );
    expect(weekdays.missing).toEqual([]);
  });

  it('exclut la taxe de séjour du revenu et l’ajoute selon le collecteur (A7)', () => {
    const host = computeStay(
      stay,
      pricing({ taxStatus: 'amount', taxCents: 1518, taxCollector: 'host' }),
    );
    expect(host.netCents).toBe(42245);
    expect(host.totalWithTaxCents).toBe(49700 + 1518);
    expect(host.expectedCollectionCents).toBe(42245 + 1518);
    const platform = computeStay(
      stay,
      pricing({ taxStatus: 'amount', taxCents: 1518, taxCollector: 'platform' }),
    );
    expect(platform.expectedCollectionCents).toBe(42245);
    const none = computeStay(stay, pricing({ taxStatus: 'none' }));
    expect([none.taxCents, none.totalWithTaxCents, none.expectedCollectionCents]).toEqual([
      0, 49700, 42245,
    ]);
    const unknown = computeStay(stay, pricing({ taxCollector: 'host' }));
    expect([unknown.totalWithTaxCents, unknown.expectedCollectionCents]).toEqual([null, null]);
    expect(computeStay(stay, pricing({ taxCollector: 'platform' })).expectedCollectionCents).toBe(
      42245,
    );
    expect(
      computeStay(stay, pricing({ taxStatus: 'amount', taxCents: 1518 })).expectedCollectionCents,
    ).toBeNull();
  });

  it('signale un revenu net négatif', () => {
    const f = computeStay(stay, pricing({ commissionSource: 'manual', commissionCents: 60000 }));
    expect(f.netCents).toBe(-10300);
    expect(f.warnings[0]).toContain('revenu net négatif');
  });
});

describe('répartition mensuelle (A1, §7)', () => {
  it('sépare le séjour du 29 décembre au 3 janvier en 3 + 2 nuits sans perdre de centime', () => {
    const p = pricing({
      discountKind: 'percent',
      discountValue: 1000,
      extrasCents: 1001,
      otherFeesCents: 333,
    });
    const s = { start: '2026-12-29', end: '2027-01-03' };
    const shares = monthlyShares(s, p)!;
    const f = computeStay(s, p);
    expect(shares.map((m) => [m.month, m.nights])).toEqual([
      ['2026-12', 3],
      ['2027-01', 2],
    ]);
    expect(sum(shares.map((m) => m.nightsCents))).toBe(f.nightsCents);
    expect(sum(shares.map((m) => m.grossCents))).toBe(f.grossCents);
    expect(sum(shares.map((m) => m.commissionCents))).toBe(f.commissionCents);
    expect(sum(shares.map((m) => m.otherFeesCents))).toBe(f.otherFeesCents);
    expect(sum(shares.map((m) => m.netCents))).toBe(f.netCents);
  });

  it('répartit les nuitées selon leur prix en mode automatique', () => {
    // 31 décembre (jeudi, 129 €) et 1er janvier 2027 (vendredi, 149 €).
    const [dec, jan] = monthlyShares({ start: '2026-12-31', end: '2027-01-02' }, pricing())!;
    expect([dec.nightsCents, jan.nightsCents]).toEqual([12900, 14900]);
    expect([dec.grossCents, jan.grossCents]).toEqual([12900 + 3500, 14900 + 3500]);
  });

  it('répartit à parts égales en mode montants réels et conserve les totaux sur de nombreux cas', () => {
    const [dec, jan] = monthlyShares(
      { start: '2026-12-31', end: '2027-01-02' },
      pricing({ mode: 'actual', actualNightsCents: 30001 }),
    )!;
    expect([dec.nightsCents, jan.nightsCents]).toEqual([15001, 15000]);
    for (let n = 1; n <= 40; n++)
      for (const rate of [1, 333, 1550]) {
        const p = pricing({ commissionRateBp: rate, extrasCents: n * 7, otherFeesCents: n });
        const s = {
          start: '2026-11-20',
          end: new Date(Date.UTC(2026, 10, 20 + n)).toISOString().slice(0, 10),
        };
        const shares = monthlyShares(s, p)!;
        expect(sum(shares.map((m) => m.netCents))).toBe(computeStay(s, p).netCents);
      }
  });

  it('ne répartit rien si la tarification est incomplète ou le séjour vide', () => {
    expect(monthlyShares(stay, pricing({ cleaningCents: null }))).toBeNull();
    expect(monthlyShares({ start: '2026-12-10', end: '2026-12-10' }, pricing())).toBeNull();
  });
});

describe('montant réel de la TVA sur commission (B4)', () => {
  it('remplace le calcul par le montant saisi', () => {
    const f = computeStay(
      stay,
      pricing({
        commissionVatBp: 2000,
        commissionVatAmountSource: 'manual',
        commissionVatCents: 1500,
      }),
    );
    expect([f.commissionVatCents, f.netCents, f.missing]).toEqual([1500, 40745, []]);
  });

  it('montant saisi vide : tarification incomplète', () => {
    const f = computeStay(stay, pricing({ commissionVatAmountSource: 'manual' }));
    expect(f.missing).toEqual(['TVA sur commission']);
  });
});

describe('versements et statut financier (A9, A10, B3)', () => {
  // Exemple de contrôle : revenu net attendu 407,54 € (TVA 20 %), taxe collectée par la plateforme.
  const priced = pricing({ commissionVatBp: 2000, taxCollector: 'platform' });
  const pay = (amountCents: number, o: Partial<Payment> = {}): Payment => ({
    id: 'p' + amountCents,
    date: '2027-01-05',
    amountCents,
    taxCents: 0,
    label: '',
    ...o,
  });

  it('enchaîne En attente, Partiellement encaissé, Encaissé et Trop-perçu', () => {
    const s = (list: Payment[]) => paymentSummary(stay, priced, list);
    expect(s([])).toMatchObject({ status: 'pending', expectedCents: 40754, remainingCents: 40754 });
    expect(s([pay(20000)])).toMatchObject({
      status: 'partial',
      receivedCents: 20000,
      remainingCents: 20754,
    });
    expect(s([pay(20000), pay(20754)])).toMatchObject({
      status: 'paid',
      remainingCents: 0,
      warnings: [],
    });
    const over = s([pay(50000)]);
    expect([over.status, over.remainingCents]).toEqual(['overpaid', -9246]);
    expect(over.warnings).toEqual(['montant encaissé supérieur au revenu net attendu']);
  });

  it('déduit les remboursements et ne compte jamais la taxe comme revenu', () => {
    const r = paymentSummary(stay, priced, [pay(40754), pay(-5000, { label: 'Geste commercial' })]);
    expect([r.status, r.receivedCents, r.remainingCents]).toEqual(['partial', 35754, 5000]);
    expect(paymentSummary(stay, priced, [pay(100), pay(-100)]).status).toBe('pending');
    const host = pricing({
      commissionVatBp: 2000,
      taxCollector: 'host',
      taxStatus: 'amount',
      taxCents: 1518,
    });
    const paid = paymentSummary(stay, host, [pay(40754 + 1518, { taxCents: 1518 })]);
    expect([paid.status, paid.receivedCents, paid.taxReceivedCents, paid.warnings]).toEqual([
      'paid',
      40754,
      1518,
      [],
    ]);
  });

  it('signale les écarts de taxe sans changer le statut', () => {
    const host = pricing({
      commissionVatBp: 2000,
      taxCollector: 'host',
      taxStatus: 'amount',
      taxCents: 1518,
    });
    const r = paymentSummary(stay, host, [pay(40754)]);
    expect(r.status).toBe('paid');
    expect(r.warnings[0]).toContain('taxe de séjour reçue');
    // Paiement partiel : écart de taxe attendu, non signalé.
    expect(paymentSummary(stay, host, [pay(100)]).warnings).toEqual([]);
    expect(paymentSummary(stay, priced, [pay(41754, { taxCents: 1000 })]).warnings).toEqual([
      'part de taxe reçue alors que la taxe est collectée par la plateforme',
    ]);
  });

  it('séjour à 0 € encaissé ; tarification absente ou incomplète : Non renseigné', () => {
    const free = pricing({ weekdayRateCents: 0, weekendRateCents: 0, cleaningCents: 0 });
    expect(paymentSummary(stay, free).status).toBe('paid');
    const none = paymentSummary(stay, undefined, [pay(1000)]);
    expect([none.status, none.expectedCents, none.remainingCents, none.receivedCents]).toEqual([
      'unknown',
      null,
      null,
      1000,
    ]);
    expect(paymentSummary(stay, pricing({ commissionVatBp: null })).status).toBe('unknown');
  });
});

// Règle 2026 du meublé non classé (C4) : 5 %, majoration 10 %, plafond 4,60 € par personne et nuit.
const RULES: TouristTaxRule[] = [
  { year: 2026, communalRateBp: 500, surchargeBp: 1000, capCents: 460 },
];
const realRates = {
  weekdayRateCents: 11100,
  weekendRateCents: 11100,
  discountKind: 'percent' as const,
  discountValue: 2000,
};

describe('réservations réelles (complément du 7 décembre 2026)', () => {
  it('Airbnb du 27 au 29 novembre 2026 : revenu net 201,54 €', () => {
    const f = computeStay(
      { start: '2026-11-27', end: '2026-11-29' },
      pricing({ ...realRates, commissionRateBp: 1550, commissionVatBp: 2000 }),
    );
    expect([f.nightsBeforeDiscountCents, f.discountCents, f.nightsCents, f.grossCents]).toEqual([
      22200, 4440, 17760, 24760,
    ]);
    expect([f.commissionCents, f.commissionVatCents, f.commissionTotalCents, f.netCents]).toEqual([
      3838, 768, 4606, 20154,
    ]);
    // Le taux TTC (18,6 %) n'est qu'informatif : appliqué directement, il donnerait 46,05 € (C1).
    expect(Math.round((24760 * 1860) / 10000)).toBe(4605);
  });

  it('Booking du 29 au 31 décembre 2026 : taxe 3,91 €, total facturé 251,51 €', () => {
    const f = computeStay(
      { start: '2026-12-29', end: '2026-12-31', adults: 2, children: 3, babies: 0 },
      pricing({ ...realRates, taxStatus: 'auto', taxRules: RULES, taxCollector: 'host' }),
    );
    expect([f.grossCents, f.taxCents, f.totalWithTaxCents]).toEqual([24760, 391, 25151]);
    expect(f.taxDetail).toMatchObject({ occupants: 5, payers: 2, cappedNights: 0 });
    expect(f.expectedCollectionCents).toBe((f.netCents ?? 0) + 391);
  });
});

describe('taxe de séjour calculée (C4, C5)', () => {
  const night = (date: string, priceCents: number) => ({ date, priceCents });
  const tax = (o: Partial<Parameters<typeof touristTax>[0]>) =>
    touristTax({
      nights: [night('2026-12-10', 9000)],
      occupants: 3,
      exempt: 1,
      rules: RULES,
      ...o,
    });

  it('compte un bébé parmi les occupants, exonéré par défaut', () => {
    const f = computeStay(
      { start: '2026-12-10', end: '2026-12-11', adults: 2, children: 0, babies: 1 },
      pricing({ weekdayRateCents: 9000, taxStatus: 'auto', taxRules: RULES }),
    );
    // 90 € / 3 occupants × 5 % = 1,50 € ; majoré 1,65 € ; × 2 adultes.
    expect([f.taxCents, f.taxDetail?.occupants, f.taxDetail?.payers]).toEqual([330, 3, 2]);
  });

  it('séjour composé uniquement de personnes exonérées : 0 €', () => {
    expect(tax({ occupants: 2, exempt: 2 }).cents).toBe(0);
    const f = computeStay(
      { start: '2026-12-10', end: '2026-12-11', adults: 2, children: 0, babies: 0 },
      pricing({ taxStatus: 'auto', taxRules: RULES, taxExemptCount: 2 }),
    );
    expect(f.taxCents).toBe(0);
  });

  it('applique le plafond par personne et par nuit, avant majoration', () => {
    const r = tax({ nights: [night('2026-12-10', 100000)], occupants: 2, exempt: 0 });
    // 1 000 € / 2 × 5 % = 25 € > 4,60 € : 4,60 × 1,1 × 2 personnes = 10,12 €.
    expect([r.cents, r.cappedNights]).toEqual([1012, 1]);
  });

  it('applique le plafond nuit par nuit lorsque les tarifs diffèrent', () => {
    const f = computeStay(
      { start: '2026-12-10', end: '2026-12-13', adults: 1, children: 0, babies: 0 },
      pricing({
        weekdayRateCents: 8000,
        weekendRateCents: 30000,
        taxStatus: 'auto',
        taxRules: RULES,
      }),
    );
    // 4,00 € + 4,60 € (plafond) + 4,60 € (plafond) = 13,20 € ; majoré : 14,52 €.
    expect([f.taxCents, f.taxDetail?.cappedNights]).toEqual([1452, 2]);
  });

  it('utilise la règle de l’année de chaque nuit et signale une année absente', () => {
    const rules = [...RULES, { year: 2027, communalRateBp: 600, surchargeBp: 1000, capCents: 460 }];
    const r = touristTax({
      nights: [night('2026-12-31', 5000), night('2027-01-01', 5000)],
      occupants: 1,
      exempt: 0,
      rules,
    });
    expect(r.cents).toBe(605); // 2,50 € (5 %) + 3,00 € (6 %), majorés : 6,05 €.
    const missing = computeStay(
      { start: '2027-01-10', end: '2027-01-11', adults: 1 },
      pricing({ taxStatus: 'auto', taxRules: RULES }),
    );
    expect(missing.taxCents).toBeNull();
    expect(missing.warnings).toEqual(['taxe de séjour non calculable : aucune règle pour 2027']);
  });

  it('refuse les cas incohérents sans exception', () => {
    expect(tax({ occupants: 0 }).reason).toBe('aucun occupant');
    expect(tax({ exempt: 4 }).reason).toBe('nombre de personnes exonérées incohérent');
    expect(tax({ nights: [{ date: '2026-12-10', priceCents: null }] }).reason).toBe(
      'montant des nuitées inconnu',
    );
    expect(tax({ rules: [{ ...RULES[0], capCents: null }] }).reason).toBe('règle 2026 incomplète');
    // Montants réels de la plateforme : nuitées réparties également.
    const actual = computeStay(
      { start: '2026-12-29', end: '2026-12-31', adults: 2, children: 3 },
      pricing({ mode: 'actual', actualNightsCents: 17760, taxStatus: 'auto', taxRules: RULES }),
    );
    expect(actual.taxCents).toBe(391);
    expect(computeStay(stay, pricing({ taxStatus: 'auto' })).taxDetail?.reason).toBe(
      'aucun occupant',
    );
  });
});

describe('commission réelle TTC (C3)', () => {
  const base = pricing({ commissionVatBp: 2000 });

  it('remplace la commission calculée et conserve le montant théorique', () => {
    const f = computeStay(stay, {
      ...base,
      commissionTtcSource: 'manual',
      commissionTtcCents: 9000,
    });
    expect([f.commissionTotalCents, f.commissionTheoreticalCents, f.netCents]).toEqual([
      9000, 8946, 40700,
    ]);
    // Pas de ventilation HT/TVA reconstituée.
    expect([f.commissionCents, f.commissionVatCents, f.commissionTtcActual]).toEqual([
      null,
      null,
      true,
    ]);
  });

  it('accepte 0 € et distingue l’absence de montant', () => {
    const zero = computeStay(stay, {
      ...base,
      commissionTtcSource: 'manual',
      commissionTtcCents: 0,
    });
    expect([zero.netCents, zero.missing]).toEqual([49700, []]);
    const none = computeStay(stay, { ...base, commissionTtcSource: 'manual' });
    expect([none.netCents, none.missing]).toEqual([null, ['commission réelle TTC']]);
    // Taux théorique absent : sans effet si le réel TTC est connu.
    const noRate = computeStay(stay, {
      ...base,
      commissionRateBp: null,
      commissionTtcSource: 'manual',
      commissionTtcCents: 100,
    });
    expect(noRate.missing).toEqual([]);
  });
});

describe('collecteur de taxe non renseigné', () => {
  it('garde le revenu net calculable et l’encaissement attendu indéterminé', () => {
    const f = computeStay(
      { ...stay, adults: 2 },
      pricing({ taxStatus: 'auto', taxRules: RULES, taxCollector: null }),
    );
    expect(f.netCents).toBe(42245);
    expect(f.taxCents).not.toBeNull();
    expect(f.expectedCollectionCents).toBeNull();
  });
});
