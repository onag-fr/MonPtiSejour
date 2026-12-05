import { describe, expect, it } from 'vitest';
import { validateData, summarize, MAX_OVERLAP_WARNINGS } from './validation';
import { defaults } from './settings';
import { seed, type Booking } from './domain';
import { LIMITS } from './limits';
import { DataError, inspectBackup } from './backup';
import { SCHEMA_VERSION } from './migrations';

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
    expect(validateData(d).data).toEqual(d);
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
