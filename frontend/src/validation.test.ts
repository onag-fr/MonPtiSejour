import { describe, expect, it } from 'vitest';
import { validateData, summarize, MAX_OVERLAP_WARNINGS } from '@monptisejour/shared/validation';
import { defaults } from '@monptisejour/shared/settings';
import { seed, type Booking } from '@monptisejour/shared/domain';
import { LIMITS, MAX_PAYMENTS } from '@monptisejour/shared/limits';
import { DataError, inspectBackup } from './backup';
import { SCHEMA_VERSION } from '@monptisejour/shared/migrations';

// Données fictives uniquement.
const base = () => ({ settings: structuredClone(defaults), bookings: structuredClone(seed) });
const extra = (o: Partial<Record<keyof Booking, unknown>> = {}) => ({
  ...seed[0],
  id: 'x1',
  start: '2027-01-10',
  end: '2027-01-13',
  ...o,
});
const withBooking = (o: Partial<Record<keyof Booking, unknown>>) => {
  const d = base();
  (d.bookings as unknown[]).push(extra(o));
  return d;
};

describe('validateData — six incohérences de l’audit (avertissements, AUD-01)', () => {
  const cases: [string, Partial<Record<keyof Booking, unknown>>, string][] = [
    ['chevauchement', { start: seed[0].start, end: seed[0].end }, 'chevauchement'],
    ['nom vide', { name: '' }, 'nom du voyageur vide'],
    ['adultes au-delà du maximum', { adults: 1000 }, '1000 adultes (maximum actuel : 7)'],
    ['aucun adulte', { adults: 0, children: 2 }, 'aucun adulte'],
    [
      'durée inférieure au minimum',
      { end: '2027-01-11' },
      '1 nuit(s) (durée minimale actuelle : 2)',
    ],
    ['véhicules au-delà du maximum', { vehicleCount: 1000 }, '1000 véhicules (maximum actuel : 5)'],
  ];
  for (const [label, o, message] of cases)
    it(label, () => {
      const r = validateData(withBooking(o));
      expect(r.errors).toEqual([]);
      expect(r.data?.bookings).toHaveLength(6);
      expect(r.warnings.join('\n')).toContain(message);
    });

  it('n’émet aucun avertissement pour les données fictives', () => {
    expect(validateData(base())).toMatchObject({ errors: [], warnings: [] });
  });

  it('accepte une rotation le même jour avec horaires compatibles', () => {
    const r = validateData(
      withBooking({ start: seed[0].end, end: '2026-12-06', arrival: '13:00' }),
    );
    expect(r.warnings.join()).not.toContain('chevauchement');
  });
});

describe('validateData — invariants techniques (erreurs, sans exception)', () => {
  const invalid: [string, unknown][] = [
    ['contenu null', null],
    ['tableau', []],
    ['paramètres absents', { bookings: [] }],
    ['paramètres texte', { settings: 'x', bookings: [] }],
    ['plateforme null', { ...base(), settings: { ...defaults, platforms: [null] } }],
    ['option null', { ...base(), settings: { ...defaults, options: [null] } }],
    ['réservations absentes', { settings: defaults }],
    ['réservation null', { ...base(), bookings: [null] }],
    ['réservation texte', { ...base(), bookings: ['x'] }],
  ];
  for (const [label, input] of invalid)
    it(label, () => {
      const r = validateData(input);
      expect(r.data).toBeUndefined();
      expect(r.errors.length).toBeGreaterThan(0);
    });

  const bookingErrors: [string, Partial<Record<keyof Booking, unknown>>, string][] = [
    ['identifiant numérique', { id: 7 }, 'identifiant invalide'],
    ['identifiant vide', { id: '' }, 'identifiant invalide'],
    ['identifiant trop long', { id: 'a'.repeat(65) }, 'identifiant invalide'],
    ['identifiant en double', { id: seed[0].id }, 'identifiant en double'],
    ['nom absent', { name: undefined }, 'champ « name »'],
    ['date invalide', { start: '2027-02-30' }, 'dates invalides'],
    ['départ avant arrivée', { end: '2027-01-09' }, 'départ antérieur'],
    ['même jour', { end: '2027-01-10' }, 'départ antérieur ou égal'],
    ['horaire invalide', { arrival: '25:00' }, 'horaires invalides'],
    ['adultes négatifs', { adults: -1 }, 'nombre « adults »'],
    ['adultes décimaux', { adults: 1.5 }, 'nombre « adults »'],
    ['plateforme inconnue', { platform: 'Inconnue' }, 'plateforme inconnue'],
    ['option inconnue', { optionIds: ['absente'] }, 'options invalides'],
    ['options en double', { optionIds: ['a', 'a'] }, 'options invalides'],
  ];
  for (const [label, o, message] of bookingErrors)
    it(label, () => {
      const r = validateData(withBooking(o));
      expect(r.data).toBeUndefined();
      expect(r.errors.join('\n')).toContain(message);
      expect(r.errors.join('\n')).toContain('Réservation n° 6');
    });
});

describe('validateData — limites techniques (AUD-16)', () => {
  it('borne la longueur des textes', () => {
    for (const [k, max] of [
      ['name', LIMITS.name],
      ['reference', LIMITS.reference],
      ['welcome', LIMITS.welcome],
      ['notes', LIMITS.notes],
    ] as const) {
      expect(validateData(withBooking({ [k]: 'x'.repeat(max) })).errors, k).toEqual([]);
      expect(validateData(withBooking({ [k]: 'x'.repeat(max + 1) })).errors[0], k).toContain(
        'trop long',
      );
    }
  });

  it('borne les nombres de voyageurs et de véhicules', () => {
    expect(validateData(withBooking({ babies: LIMITS.count })).errors).toEqual([]);
    expect(validateData(withBooking({ babies: LIMITS.count + 1 })).errors).toHaveLength(1);
    expect(validateData(withBooking({ vehicleCount: 1e9 })).errors).toHaveLength(1);
  });

  it('borne le nombre de réservations', () => {
    const many = (n: number) =>
      Array.from({ length: n }, (_, i) => ({
        ...seed[0],
        id: 'r' + i,
        start: '2030-01-01',
        end: '2030-01-03',
      }));
    expect(validateData({ settings: defaults, bookings: many(LIMITS.bookings) }).errors).toEqual(
      [],
    );
    expect(
      validateData({ settings: defaults, bookings: many(LIMITS.bookings + 1) }).errors[0],
    ).toContain('Trop de réservations');
  });

  it('borne plateformes, options et noms des paramètres', () => {
    const platforms = (n: number) =>
      Array.from({ length: n }, (_, i) => ({
        id: 'p' + i,
        name: 'P' + i,
        color: '#000000',
        commissionRateBp: null,
        commissionVatBp: null,
        taxCollector: null,
        active: true,
      }));
    const ok = { settings: { ...defaults, platforms: platforms(LIMITS.platforms) }, bookings: [] };
    expect(validateData(ok).errors).toEqual([]);
    const tooMany = { ...ok, settings: { ...ok.settings, platforms: platforms(51) } };
    expect(validateData(tooMany).errors).toHaveLength(1);
    const longName = { settings: { ...defaults, appName: 'x'.repeat(201) }, bookings: [] };
    expect(validateData(longName).errors).toHaveLength(1);
  });
});

describe('validateData — performance', () => {
  it('reste rapide avec 5 000 réservations toutes en chevauchement', () => {
    const bookings = Array.from({ length: LIMITS.bookings }, (_, i) => ({
      ...seed[0],
      id: 'r' + i,
      start: '2030-01-01',
      end: '2030-01-03',
    }));
    const t = performance.now();
    const r = validateData({ settings: defaults, bookings });
    expect(performance.now() - t).toBeLessThan(2000);
    expect(r.errors).toEqual([]);
    expect(r.warnings.at(-1)).toBe('Autres chevauchements non détaillés.');
    expect(r.warnings.filter((w) => w.includes('chevauchement avec'))).toHaveLength(
      MAX_OVERLAP_WARNINGS,
    );
  });
});

describe('validateData — nettoyage', () => {
  it('ne conserve que les champs connus', () => {
    const d = withBooking({ pirate: '<script>' } as Record<string, unknown>);
    (d.settings as Record<string, unknown>).inconnu = 1;
    (d.settings.platforms[0] as Record<string, unknown>).inconnu = 1;
    const r = validateData(d);
    expect(r.data?.bookings[5]).not.toHaveProperty('pirate');
    expect(r.data?.settings).not.toHaveProperty('inconnu');
    expect(r.data?.settings.platforms[0]).not.toHaveProperty('inconnu');
  });

  it('préserve exactement les données valides', () => {
    const d = base();
    d.settings.options = [{ id: 'bed', name: 'Lit bébé', active: false }];
    d.settings.platforms[0].managementUrl = 'https://example.com/';
    d.bookings[0] = { ...d.bookings[0], optionIds: ['bed'], vehicleCount: 2 };
    delete d.bookings[1].vehicleCount;
    delete d.bookings[1].optionIds;
    expect(validateData(d).data).toEqual({ ...d, checklists: [], tasks: [] });
  });
});

describe('inspectBackup', () => {
  const json = (d: unknown) => JSON.stringify({ schemaVersion: SCHEMA_VERSION, ...(d as object) });

  it('détaille les erreurs dans une DataError', () => {
    try {
      inspectBackup(json(withBooking({ adults: -1 })));
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(DataError);
      expect((e as DataError).details[0]).toContain('Réservation n° 6');
    }
  });

  it('refuse un JSON illisible, null ou trop volumineux sans exception technique', () => {
    for (const raw of ['{abc', 'null', ' '.repeat(LIMITS.fileBytes + 1)])
      expect(() => inspectBackup(raw)).toThrow(DataError);
  });

  it('renvoie les avertissements avec les données', () => {
    const r = inspectBackup(json(withBooking({ name: '' })));
    expect(r.data.bookings).toHaveLength(6);
    expect(r.warnings).toHaveLength(1);
  });
});

describe('summarize', () => {
  it('limite la liste affichée', () => {
    const list = Array.from({ length: 25 }, (_, i) => String(i));
    expect(summarize(list)).toHaveLength(21);
    expect(summarize(list)[20]).toBe('… et 5 autre(s).');
    expect(summarize(['a'])).toEqual(['a']);
  });
});

describe('tarification (format 3, V0.2.9.0)', () => {
  const pricing = {
    mode: 'auto',
    weekdayRateCents: 12900,
    weekdayRateSource: 'auto',
    weekendRateCents: 14900,
    weekendRateSource: 'manual',
    actualNightsCents: null,
    discountKind: 'percent',
    discountValue: 1000,
    cleaningCents: 7000,
    cleaningSource: 'auto',
    extrasCents: 0,
    otherFeesCents: 250,
    commissionRateBp: 1550,
    commissionRateSource: 'auto',
    commissionCents: 7704,
    commissionSource: 'manual',
    commissionVatBp: 2000,
    commissionVatSource: 'auto',
    commissionVatCents: null,
    commissionVatAmountSource: 'auto',
    commissionTtcCents: 0,
    commissionTtcSource: 'manual',
    taxStatus: 'amount',
    taxCents: 1518,
    taxCollector: 'host',
    taxRules: [{ year: 2026, communalRateBp: 500, surchargeBp: 1000, capCents: 460 }],
    taxExemptCount: 3,
  };

  it('conserve à l’identique une tarification valide et retire les champs inconnus', () => {
    const r = validateData(withBooking({ pricing: { ...pricing, inconnu: 1 } }));
    expect(r.errors).toEqual([]);
    expect(r.data?.bookings[5].pricing).toEqual(pricing);
    expect(r.data?.bookings[0]).not.toHaveProperty('pricing');
  });

  it('refuse une tarification incohérente', () => {
    const cases: [string, Record<string, unknown>, string][] = [
      ['mode', { mode: 'autre' }, 'mode de tarification'],
      ['montant négatif', { cleaningCents: -1 }, 'cleaningCents'],
      ['montant décimal', { extrasCents: 1.5 }, 'extrasCents'],
      ['montant excessif', { otherFeesCents: LIMITS.amountCents + 1 }, 'otherFeesCents'],
      ['origine', { cleaningSource: 'ailleurs' }, 'cleaningSource'],
      ['remise > 100 %', { discountValue: 10001 }, 'remise invalide'],
      ['type de remise', { discountKind: 'cadeau' }, 'type de remise'],
      ['taux', { commissionRateBp: 10001 }, 'taux de commission'],
      ['taxe sans montant', { taxCents: null }, 'montant de taxe manquant'],
      ['collecteur', { taxCollector: 'mairie' }, 'collecteur'],
    ];
    for (const [label, change, message] of cases) {
      const r = validateData(withBooking({ pricing: { ...pricing, ...change } }));
      expect(r.data, label).toBeUndefined();
      expect(r.errors.join(' '), label).toContain(message);
    }
    expect(validateData(withBooking({ pricing: 'gratuit' })).errors.join(' ')).toContain(
      'tarification invalide',
    );
  });

  it('contrôle les paramètres de tarification', () => {
    const bad = (s: unknown) => validateData({ settings: s, bookings: [] }).errors.length > 0;
    expect(bad({ ...defaults, pricing: { ...defaults.pricing, cleaningCents: -5 } })).toBe(true);
    expect(bad({ ...defaults, pricing: undefined })).toBe(true);
    const platforms = (o: Record<string, unknown>) =>
      defaults.platforms.map((p, i) => (i ? p : { ...p, ...o }));
    expect(bad({ ...defaults, platforms: platforms({ commissionRateBp: 15.5 }) })).toBe(true);
    expect(bad({ ...defaults, platforms: platforms({ taxCollector: 'mairie' }) })).toBe(true);
    expect(bad({ ...defaults, platforms: platforms({ commissionRateBp: null }) })).toBe(false);
    const ok = validateData({
      settings: {
        ...defaults,
        pricing: { weekdayNightCents: null, weekendNightCents: 0, cleaningCents: 0 },
      },
      bookings: [],
    });
    expect(ok.data?.settings.pricing).toEqual({
      weekdayNightCents: null,
      weekendNightCents: 0,
      cleaningCents: 0,
    });
    expect(ok.data?.settings.platforms[0]).toMatchObject({
      commissionRateBp: 1550,
      taxCollector: null,
    });
  });
});

describe('versements (format 5, V0.2.9.2)', () => {
  const ok = [
    { id: 'p1', date: '2026-11-15', amountCents: 20000, taxCents: 0, label: 'Acompte' },
    { id: 'p2', date: '2027-01-05', amountCents: -5000, taxCents: -100, label: 'Geste commercial' },
  ];

  it('conserve des versements valides et retire les champs inconnus', () => {
    const r = validateData(withBooking({ payments: ok.map((x) => ({ ...x, inconnu: 1 })) }));
    expect(r.errors).toEqual([]);
    expect(r.data?.bookings[5].payments).toEqual(ok);
    expect(r.data?.bookings[0]).not.toHaveProperty('payments');
  });

  it('refuse des versements incohérents', () => {
    const cases: [string, unknown, string][] = [
      ['liste', 'aucun', 'versements invalides'],
      ['élément', [null], 'versement n° 1 invalide'],
      ['identifiant', [{ ...ok[0], id: 'a b' }], 'identifiant invalide'],
      ['doublon', [ok[0], { ...ok[1], id: 'p1' }], 'identifiant en double'],
      ['date', [{ ...ok[0], date: '2026-02-30' }], 'date invalide'],
      ['montant nul', [{ ...ok[0], amountCents: 0 }], 'montant invalide ou nul'],
      ['montant décimal', [{ ...ok[0], amountCents: 1.5 }], 'montant invalide'],
      ['taxe', [{ ...ok[0], taxCents: 'x' }], 'part de taxe invalide'],
      ['taxe de signe opposé', [{ ...ok[0], taxCents: -1 }], 'part de taxe incohérente'],
      ['taxe supérieure', [{ ...ok[0], taxCents: 20001 }], 'part de taxe incohérente'],
      ['libellé', [{ ...ok[0], label: 'l'.repeat(LIMITS.paymentLabel + 1) }], 'libellé invalide'],
      ['motif', [{ ...ok[1], label: ' ' }], 'motif du remboursement manquant'],
      [
        'nombre',
        Array.from({ length: LIMITS.payments + 1 }, (_, i) => ({ ...ok[0], id: 'p' + i })),
        'trop de versements',
      ],
    ];
    for (const [label, payments, message] of cases) {
      const r = validateData(withBooking({ payments }));
      expect(r.data, label).toBeUndefined();
      expect(r.errors.join(' '), label).toContain(message);
    }
  });
  it('une seule limite de 50 versements (V0.4.6.0, D9, AB21) : 50 acceptés, 51 refusés', () => {
    expect([MAX_PAYMENTS, LIMITS.payments]).toEqual([50, 50]);
    const many = Array.from({ length: 50 }, (_, i) => ({ ...ok[0], id: 'p' + i }));
    const r = validateData(withBooking({ payments: many }));
    expect(r.errors).toEqual([]);
    expect(r.data?.bookings[5].payments).toHaveLength(50);
    const over = validateData(withBooking({ payments: [...many, { ...ok[0], id: 'p50' }] }));
    expect(over.errors.join(' ')).toContain('trop de versements (50 maximum)');
  });
});

describe('taxe de séjour et commission TTC (format 6, V0.2.9.3)', () => {
  const priced = (o: Record<string, unknown>) => {
    const d = base();
    const pricing = {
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
      commissionVatBp: 2000,
      commissionVatSource: 'auto',
      commissionVatCents: null,
      commissionVatAmountSource: 'auto',
      commissionTtcCents: null,
      commissionTtcSource: 'auto',
      taxStatus: 'auto',
      taxCents: null,
      taxCollector: null,
      taxRules: [{ year: 2026, communalRateBp: 500, surchargeBp: 1000, capCents: 460 }],
      taxExemptCount: null,
      ...o,
    };
    (d.bookings as unknown[]).push(extra({ adults: 2, children: 1, babies: 1, pricing }));
    return d;
  };

  it('accepte la taxe calculée et un nombre d’exonérés égal au nombre d’occupants', () => {
    expect(validateData(priced({ taxExemptCount: 4 })).errors).toEqual([]);
  });

  it('refuse les exonérés au-delà des occupants et les règles incohérentes', () => {
    const cases: [string, Record<string, unknown>, string][] = [
      ['exonérés', { taxExemptCount: 5 }, 'supérieur au nombre d’occupants'],
      ['exonérés négatifs', { taxExemptCount: -1 }, 'exonérées invalide'],
      [
        'règles',
        { taxRules: [{ year: 2026, communalRateBp: 500, surchargeBp: 1000, capCents: -1 }] },
        'règles de taxe invalides',
      ],
      [
        'années en double',
        {
          taxRules: [
            { year: 2026, communalRateBp: 1, surchargeBp: 1, capCents: 1 },
            { year: 2026, communalRateBp: 1, surchargeBp: 1, capCents: 1 },
          ],
        },
        'règles de taxe invalides',
      ],
      ['statut', { taxStatus: 'estimée' }, 'statut de taxe invalide'],
      ['commission TTC', { commissionTtcCents: -1 }, 'commissionTtcCents'],
      ['origine TTC', { commissionTtcSource: 'autre' }, 'commissionTtcSource'],
    ];
    for (const [label, change, message] of cases) {
      const r = validateData(priced(change));
      expect(r.data, label).toBeUndefined();
      expect(r.errors.join(' '), label).toContain(message);
    }
  });

  it('contrôle les règles annuelles des paramètres', () => {
    const bad = (rules: unknown) =>
      validateData({ settings: { ...defaults, touristTaxRules: rules }, bookings: [] }).errors
        .length > 0;
    expect(bad([])).toBe(false);
    expect(bad(undefined)).toBe(true);
    expect(bad([{ year: 1999, communalRateBp: 0, surchargeBp: 0, capCents: 0 }])).toBe(true);
    expect(
      bad(
        Array.from({ length: LIMITS.taxRules + 1 }, (_, i) => ({
          year: 2000 + i,
          communalRateBp: 0,
          surchargeBp: 0,
          capCents: 0,
        })),
      ),
    ).toBe(true);
    const kept = validateData({
      settings: {
        ...defaults,
        touristTaxRules: [
          { year: 2027, communalRateBp: 500, surchargeBp: null, capCents: 460, x: 1 },
        ],
      },
      bookings: [],
    });
    expect(kept.data?.settings.touristTaxRules).toEqual([
      { year: 2027, communalRateBp: 500, surchargeBp: null, capCents: 460 },
    ]);
  });
});

describe('réglage « Suivre les versements » (E1)', () => {
  it('exige un booléen', () => {
    const bad = (v: unknown) =>
      validateData({ settings: { ...defaults, trackPayments: v }, bookings: [] }).errors.length > 0;
    expect([bad(true), bad(false), bad('oui'), bad(undefined)]).toEqual([false, false, true, true]);
  });
});
