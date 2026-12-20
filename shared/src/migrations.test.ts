import { describe, expect, it } from 'vitest';
import { migrate, SCHEMA_VERSION } from './migrations';
import { defaults } from './settings';
import { blank } from './domain';

// Données fictives reproduisant les formats historiques.
const legacyBooking = (id: number) => ({
  ...blank('2026-12-10', defaults),
  id,
  name: 'Fictif',
  platform: 'Direct',
});
const settingsV0272 = () => {
  // Avant V0.2.7.2 : pas de maximum d'enfants ; avant V0.2.7.4 : pas d'options.
  const s: Partial<typeof defaults> = { ...structuredClone(defaults), capacity: 15 };
  delete s.children;
  delete s.options;
  return s;
};

describe('migrate', () => {
  it('migre les données locales sans version (format 0)', () => {
    const m = migrate({ settings: settingsV0272(), bookings: [legacyBooking(1796463324415)] });
    expect(m.ok).toBe(true);
    if (!m.ok) return;
    expect(m.from).toBe(0);
    expect(m.value.schemaVersion).toBeUndefined();
    const v = m.value as { settings: typeof defaults; bookings: { id: unknown }[] };
    expect(v.bookings[0].id).toBe('1796463324415');
    expect(v.settings.children).toBe(15);
    expect(v.settings.options).toEqual([]);
  });

  it('migre une sauvegarde V0.2.7.1 (format 1)', () => {
    const m = migrate(
      { schemaVersion: 1, settings: settingsV0272(), bookings: [legacyBooking(3)] },
      { requireVersion: true },
    );
    expect(m.ok && m.from).toBe(1);
    expect(m.ok && (m.value.bookings as { id: unknown }[])[0].id).toBe('3');
  });

  it('conserve options, URL de gestion et champs existants', () => {
    const settings = structuredClone(defaults);
    settings.options = [{ id: 'bed', name: 'Lit bébé', active: false }];
    settings.platforms[0].managementUrl = 'https://example.com/';
    const booking = { ...legacyBooking(7), optionIds: ['bed'], vehicleCount: 0, notes: 'Note' };
    const m = migrate({ schemaVersion: 1, settings, bookings: [booking] });
    expect(m.ok && m.value).toEqual({
      settings,
      bookings: [{ ...booking, id: '7' }],
      checklists: [],
      tasks: [],
    });
  });

  it('est idempotente et ne modifie pas les données reçues', () => {
    const input = { schemaVersion: 1, settings: settingsV0272(), bookings: [legacyBooking(5)] };
    const copy = structuredClone(input);
    const first = migrate(input);
    expect(input).toEqual(copy);
    if (!first.ok) throw Error(first.error);
    const second = migrate({ ...first.value, schemaVersion: SCHEMA_VERSION });
    expect(second.ok && second.value).toEqual(first.value);
    expect(second.ok && second.from).toBe(SCHEMA_VERSION);
  });

  it('laisse les éléments invalides à la validation', () => {
    const m = migrate({ schemaVersion: 1, settings: null, bookings: [null, { id: -1 }] });
    expect(m.ok && m.value).toEqual({
      settings: null,
      bookings: [null, { id: -1 }],
      checklists: [],
      tasks: [],
    });
  });

  it('refuse les versions absentes, invalides ou futures', () => {
    expect(migrate({ settings: {} }, { requireVersion: true }).ok).toBe(false);
    for (const schemaVersion of [-1, 1.5, '1', null])
      expect(migrate({ schemaVersion }).ok, String(schemaVersion)).toBe(false);
    const future = migrate({ schemaVersion: SCHEMA_VERSION + 1 });
    expect(!future.ok && future.error).toContain('version plus récente');
  });

  it('refuse un contenu qui n’est pas un objet', () => {
    for (const input of [null, 'texte', 42, []]) expect(migrate(input).ok).toBe(false);
  });
});

describe('format 3 : tarification (V0.2.9.0)', () => {
  const v2 = () => {
    const settings: Record<string, unknown> = structuredClone(defaults);
    delete settings.pricing;
    settings.platforms = [
      ...defaults.platforms.map(
        ({ commissionRateBp: _c, commissionVatBp: _v, taxCollector: _t, ...p }) => p,
      ),
      { id: 'custom', name: 'Gîtes de France', color: '#123456', active: true },
    ];
    return { schemaVersion: 2, settings, bookings: [legacyBooking(1)] };
  };

  it('ajoute les tarifs et taux initiaux sans toucher aux réservations', () => {
    const m = migrate(v2());
    if (!m.ok) throw Error(m.error);
    const s = m.value.settings as typeof defaults;
    expect(s.pricing).toEqual({
      weekdayNightCents: 12900,
      weekendNightCents: 14900,
      cleaningCents: 7000,
    });
    expect(s.platforms.map((p) => [p.id, p.commissionRateBp, p.taxCollector])).toEqual([
      ['Airbnb', 1550, null],
      ['Booking', 1500, null],
      ['Direct', 0, 'host'],
      ['custom', null, null],
    ]);
    expect((m.value.bookings as Record<string, unknown>[])[0]).not.toHaveProperty('pricing');
  });

  it('ne remplace jamais une valeur existante', () => {
    const d = v2();
    const s = d.settings as Record<string, unknown>;
    s.pricing = { weekdayNightCents: 9900, weekendNightCents: null, cleaningCents: 0 };
    (s.platforms as Record<string, unknown>[])[0].commissionRateBp = 300;
    const m = migrate(d);
    if (!m.ok) throw Error(m.error);
    const out = m.value.settings as typeof defaults;
    expect(out.pricing).toEqual(s.pricing);
    expect(out.platforms[0].commissionRateBp).toBe(300);
  });

  it('migre les données locales et sauvegardes des formats 0, 1 et 2 vers le format courant', () => {
    for (const schemaVersion of [undefined, 1, 2]) {
      const m = migrate({ ...v2(), schemaVersion });
      expect(m.ok && (m.value.settings as typeof defaults).pricing.cleaningCents).toBe(7000);
    }
  });
});

describe('format 4 : TVA sur la commission (V0.2.9.1, A14)', () => {
  const v3 = () => {
    const settings: Record<string, unknown> = structuredClone(defaults);
    settings.platforms = [
      ...defaults.platforms.map(({ commissionVatBp: _v, ...p }) => p),
      {
        id: 'custom',
        name: 'Gîtes de France',
        color: '#123456',
        active: true,
        commissionRateBp: 1000,
        taxCollector: null,
      },
    ];
    const priced = {
      ...legacyBooking(2),
      id: 'b2',
      pricing: { mode: 'auto', commissionRateBp: 1500, commissionCents: null },
    };
    return { schemaVersion: 3, settings, bookings: [legacyBooking(1), priced] };
  };

  it('ajoute les taux initiaux aux plateformes d’origine seulement', () => {
    const m = migrate(v3());
    if (!m.ok) throw Error(m.error);
    expect(m.from).toBe(3);
    const s = m.value.settings as typeof defaults;
    expect(s.platforms.map((p) => [p.id, p.commissionVatBp])).toEqual([
      ['Airbnb', 2000],
      ['Booking', 2000],
      ['Direct', 0],
      ['custom', null],
    ]);
  });

  it('laisse la TVA non renseignée dans les tarifications existantes, sans autre changement', () => {
    const d = v3();
    const m = migrate(d);
    if (!m.ok) throw Error(m.error);
    const [plain, priced] = m.value.bookings as Record<string, unknown>[];
    expect(plain).not.toHaveProperty('pricing');
    expect(priced.pricing).toEqual({
      ...(d.bookings[1].pricing as object),
      commissionVatBp: null,
      commissionVatSource: 'auto',
      // Étape suivante (format 5) : montant de TVA calculé.
      commissionVatCents: null,
      commissionVatAmountSource: 'auto',
      // Étape suivante (format 6) : commission TTC et taxe calculée non renseignées.
      commissionTtcCents: null,
      commissionTtcSource: 'auto',
      taxRules: null,
      taxExemptCount: null,
    });
  });

  it('ne remplace jamais un taux existant et ne modifie pas l’objet reçu', () => {
    const d = v3();
    (d.settings.platforms as Record<string, unknown>[])[0].commissionVatBp = 550;
    const copy = structuredClone(d);
    const m = migrate(d);
    if (!m.ok) throw Error(m.error);
    expect((m.value.settings as typeof defaults).platforms[0].commissionVatBp).toBe(550);
    expect(d).toEqual(copy);
  });

  it('accepte les anciennes sauvegardes (formats 0 à 2) jusqu’au format 4', () => {
    for (const schemaVersion of [undefined, 1, 2]) {
      const m = migrate({ ...v3(), schemaVersion });
      expect(m.ok && (m.value.settings as typeof defaults).platforms[1].commissionVatBp).toBe(2000);
    }
  });
});

describe('format 5 : versements et TVA saisie (V0.2.9.2)', () => {
  it('ajoute le montant de TVA calculé aux tarifications existantes, sans autre changement', () => {
    const priced = {
      ...legacyBooking(2),
      id: 'b2',
      pricing: { mode: 'auto', commissionVatBp: 2000 },
    };
    const d = {
      schemaVersion: 4,
      settings: structuredClone(defaults),
      bookings: [legacyBooking(1), priced],
    };
    const copy = structuredClone(d);
    const m = migrate(d);
    if (!m.ok) throw Error(m.error);
    const [plain, out] = m.value.bookings as Record<string, unknown>[];
    expect(plain).not.toHaveProperty('pricing');
    expect(plain).not.toHaveProperty('payments');
    expect(out.pricing).toEqual({
      ...priced.pricing,
      commissionVatCents: null,
      commissionVatAmountSource: 'auto',
      // Étape suivante (format 6) : commission TTC et taxe calculée non renseignées.
      commissionTtcCents: null,
      commissionTtcSource: 'auto',
      taxRules: null,
      taxExemptCount: null,
    });
    expect(m.value.settings).toEqual(d.settings);
    expect(d).toEqual(copy);
  });

  it('ne remplace pas un montant déjà présent', () => {
    const pricing = { commissionVatCents: 1500, commissionVatAmountSource: 'manual' };
    const m = migrate({
      schemaVersion: 4,
      settings: structuredClone(defaults),
      bookings: [{ ...legacyBooking(1), id: 'x', pricing }],
    });
    expect(m.ok && (m.value.bookings as Record<string, unknown>[])[0].pricing).toMatchObject(
      pricing,
    );
  });
});

describe('format 6 : taxe de séjour calculée et commission TTC (V0.2.9.3)', () => {
  const v5 = () => {
    const settings: Record<string, unknown> = structuredClone(defaults);
    delete settings.touristTaxRules;
    const priced = {
      ...legacyBooking(2),
      id: 'b2',
      pricing: { mode: 'auto', taxStatus: 'amount', taxCents: 391 },
    };
    return { schemaVersion: 5, settings, bookings: [legacyBooking(1), priced] };
  };

  it('ajoute la règle initiale 2026 et ne recalcule aucune taxe existante', () => {
    const d = v5();
    const copy = structuredClone(d);
    const m = migrate(d);
    if (!m.ok) throw Error(m.error);
    expect((m.value.settings as typeof defaults).touristTaxRules).toEqual([
      { year: 2026, communalRateBp: 500, surchargeBp: 1000, capCents: 460 },
    ]);
    const [plain, priced] = m.value.bookings as Record<string, unknown>[];
    expect(plain).not.toHaveProperty('pricing');
    expect(priced.pricing).toEqual({
      ...(d.bookings[1].pricing as object),
      commissionTtcCents: null,
      commissionTtcSource: 'auto',
      taxRules: null,
      taxExemptCount: null,
    });
    expect(d).toEqual(copy);
  });

  it('ne remplace pas des règles ou des montants déjà présents', () => {
    const d = v5();
    d.settings.touristTaxRules = [];
    const pricing = { commissionTtcCents: 0, commissionTtcSource: 'manual' };
    d.bookings[1] = { ...d.bookings[1], pricing } as (typeof d.bookings)[1];
    const m = migrate(d);
    if (!m.ok) throw Error(m.error);
    expect((m.value.settings as typeof defaults).touristTaxRules).toEqual([]);
    expect((m.value.bookings as Record<string, unknown>[])[1].pricing).toEqual(pricing);
  });

  it('amène une sauvegarde du format 1 jusqu’au format 6', () => {
    const settings: Record<string, unknown> = structuredClone(defaults);
    delete settings.touristTaxRules;
    const m = migrate({ schemaVersion: 1, settings, bookings: [legacyBooking(1)] });
    expect(m.ok && (m.value.settings as typeof defaults).touristTaxRules.length).toBe(1);
  });
});

describe('format 7 : suivi des versements (V0.2.9.6, E1, E2)', () => {
  it('ajoute le réglage désactivé sans toucher aux versements', () => {
    const settings: Record<string, unknown> = structuredClone(defaults);
    delete settings.trackPayments;
    const payments = [{ id: 'p', date: '2026-12-01', amountCents: 100, taxCents: 0, label: '' }];
    const d = {
      schemaVersion: 6,
      settings,
      bookings: [{ ...legacyBooking(1), id: 'x', payments }],
    };
    const m = migrate(d);
    if (!m.ok) throw Error(m.error);
    expect((m.value.settings as typeof defaults).trackPayments).toBe(false);
    expect((m.value.bookings as Record<string, unknown>[])[0].payments).toEqual(payments);
    expect(d.settings).not.toHaveProperty('trackPayments');
  });

  it('conserve un réglage déjà présent', () => {
    const m = migrate({
      schemaVersion: 6,
      settings: { ...structuredClone(defaults), trackPayments: true },
      bookings: [],
    });
    expect(m.ok && (m.value.settings as typeof defaults).trackPayments).toBe(true);
  });
});
