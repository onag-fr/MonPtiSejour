import { describe, expect, it } from 'vitest';
import {
  entityErrors,
  fromEntities,
  keyErrors,
  TABLE_LIMITS,
  toEntities,
} from './tableStorageModel';
import { defaults } from '../settings';
import { seed, type Booking } from '../domain';
import type { BookingPricing } from '../finance';
import { LIMITS } from '../limits';

const pricing: BookingPricing = {
  mode: 'auto',
  weekdayRateCents: 12900,
  weekdayRateSource: 'auto',
  weekendRateCents: null,
  weekendRateSource: 'manual',
  actualNightsCents: null,
  discountKind: 'amount',
  discountValue: 1500,
  cleaningCents: 0,
  cleaningSource: 'manual',
  extrasCents: 0,
  otherFeesCents: 250,
  commissionRateBp: 1550,
  commissionRateSource: 'auto',
  commissionCents: null,
  commissionSource: 'auto',
  commissionVatBp: null,
  commissionVatSource: 'manual',
  commissionVatCents: 1491,
  commissionVatAmountSource: 'manual',
  commissionTtcCents: 0,
  commissionTtcSource: 'manual',
  taxStatus: 'unknown',
  taxCents: null,
  taxCollector: null,
  taxRules: null,
  taxExemptCount: null,
};
const data = () => ({
  settings: {
    ...structuredClone(defaults),
    options: [{ id: 'bed', name: 'Lit bébé', active: false }],
    pricing: { weekdayNightCents: 12900, weekendNightCents: null, cleaningCents: 0 },
  },
  bookings: [
    {
      ...seed[0],
      optionIds: ['bed'],
      vehicleCount: 0,
      pricing,
      payments: [
        { id: 'b', date: '2026-11-15', amountCents: 20000, taxCents: 0, label: 'Acompte' },
        { id: 'a', date: '2027-01-05', amountCents: -5000, taxCents: -100, label: 'Geste' },
        { id: 'c', date: '2027-01-06', amountCents: 100, taxCents: 0, label: '' },
      ],
    },
    {
      ...seed[1],
      pricing: {
        ...pricing,
        taxStatus: 'auto',
        taxCollector: 'host',
        taxRules: [{ year: 2026, communalRateBp: 500, surchargeBp: null, capCents: 460 }],
        taxExemptCount: 0,
      },
    },
    seed[2],
  ] as Booking[],
});

describe('modèle Azure Table Storage (préparation V0.3.x)', () => {
  it('fait l’aller-retour sans perte (nulls, zéros, options, tarification)', () => {
    const d = data();
    const entities = toEntities(d, 'les-chambres-des-secrets');
    expect(entities.map((e) => e.RowKey)).toEqual([
      'settings',
      'booking_1',
      'payment_1_b',
      'payment_1_a',
      'payment_1_c',
      'booking_2',
      'booking_3',
    ]);
    for (const e of entities) expect(entityErrors(e), e.RowKey).toEqual([]);
    expect(fromEntities(entities)).toEqual(d);
    // Ordre de saisie restitué même si le service renvoie les entités triées par clé.
    const sorted = [...entities].sort((x, y) => x.RowKey.localeCompare(y.RowKey));
    expect(fromEntities(sorted).bookings.find((b) => b.id === '1')?.payments).toEqual(
      d.bookings[0].payments,
    );
  });

  it('produit des entités plates conformes aux contraintes du service', () => {
    for (const e of toEntities(data(), 'les-chambres-des-secrets')) {
      expect(entityErrors(e), e.RowKey).toEqual([]);
      for (const v of Object.values(e)) expect(['string', 'number', 'boolean']).toContain(typeof v);
    }
  });

  it('respecte les limites avec des valeurs maximales de l’application', () => {
    const d = data();
    d.settings.platforms = Array.from({ length: LIMITS.platforms }, (_, i) => ({
      id: 'p'.repeat(LIMITS.id - 3) + i,
      name: 'n'.repeat(LIMITS.name),
      color: '#000000',
      active: true,
      managementUrl: 'https://example.com/' + 'u'.repeat(LIMITS.url - 20),
      commissionRateBp: LIMITS.rateBp,
      commissionVatBp: LIMITS.rateBp,
      taxCollector: 'platform',
    }));
    d.bookings = [
      {
        ...seed[0],
        id: 'x'.repeat(LIMITS.id),
        name: 'n'.repeat(LIMITS.name),
        reference: 'r'.repeat(LIMITS.reference),
        welcome: 'w'.repeat(LIMITS.welcome),
        notes: 'é'.repeat(LIMITS.notes),
        pricing: { ...pricing, extrasCents: LIMITS.amountCents },
      },
    ];
    const errors = toEntities(d, 'p').flatMap(entityErrors);
    // Les plateformes au maximum dépassent 64 Kio dans un seul champ : à scinder côté backend.
    expect(errors).toEqual(['texte trop long : platformsJson']);
  });

  it('exclut le logo, destiné à Azure Blob Storage', () => {
    const d = data();
    d.settings.logo = 'data:image/png;base64,' + 'A'.repeat(3_000_000);
    const [settings] = toEntities(d, 'p');
    expect(settings).not.toHaveProperty('logo');
    expect(settings.hasLogo).toBe(true);
    expect(entityErrors(settings)).toEqual([]);
    expect(fromEntities(toEntities(d, 'p'), 'blob').settings.logo).toBe('blob');
  });

  it('détecte les clés et entités invalides', () => {
    expect(keyErrors('booking_1')).toEqual([]);
    for (const bad of [
      'a/b',
      'a#b',
      'a?b',
      'a' + String.fromCharCode(92) + 'b',
      'a' + String.fromCharCode(10),
    ])
      expect(keyErrors(bad), JSON.stringify(bad)).toEqual(['caractère interdit']);
    expect(keyErrors('')).toEqual(['clé vide']);
    expect(keyErrors('k'.repeat(TABLE_LIMITS.keyChars + 1))).toEqual(['clé trop longue']);
    expect(
      entityErrors({ PartitionKey: 'p', RowKey: 'r', objet: { a: 1 }, n: Number.NaN }),
    ).toEqual(['type non pris en charge : objet', 'nombre invalide : n']);
    const many = Object.fromEntries(
      Array.from({ length: TABLE_LIMITS.properties + 1 }, (_, i) => ['p' + i, i]),
    );
    expect(entityErrors({ PartitionKey: 'p', RowKey: 'r', ...many })).toContain(
      'trop de propriétés',
    );
    const huge = Object.fromEntries(
      Array.from({ length: 40 }, (_, i) => ['t' + i, 'x'.repeat(30_000)]),
    );
    expect(entityErrors({ PartitionKey: 'p', RowKey: 'r', ...huge })).toContain(
      'entité trop volumineuse',
    );
    expect(() => fromEntities([])).toThrow('Entité de paramètres absente.');
  });
});

describe('modèle Azure Table Storage : cas limites', () => {
  it('signale des clés invalides dans une entité', () => {
    expect(entityErrors({ PartitionKey: 'a/b', RowKey: '' })).toEqual([
      'PartitionKey : caractère interdit',
      'RowKey : clé vide',
    ]);
    expect(entityErrors({ RowKey: 'r' })).toEqual(['PartitionKey : clé vide']);
    expect(keyErrors('a' + String.fromCharCode(130))).toEqual(['caractère interdit']);
    expect(keyErrors('é-ü_1')).toEqual([]);
  });

  it('conserve une réservation sans liste d’options ni tarification', () => {
    const { optionIds: _o, ...withoutOptions } = seed[3];
    const d = { settings: structuredClone(defaults), bookings: [withoutOptions as Booking] };
    const back = fromEntities(toEntities(d, 'p'));
    expect(back.bookings[0]).toEqual(withoutOptions);
    expect(back.bookings[0]).not.toHaveProperty('optionIds');
    expect(back.bookings[0]).not.toHaveProperty('pricing');
  });
});
