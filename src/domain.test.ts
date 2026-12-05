import { describe, it, expect } from 'vitest';
import { blank, canSave, checks, minimumDeparture, people, seed, type Booking } from './domain';
import { defaults, settings as legacySettings, type Settings } from './settings';

const S: Settings = defaults;
describe('Réservations', () => {
  it('exclut les bébés de la capacité', () => {
    const r = { ...blank('2026-12-01', S), adults: 7, children: 1, babies: 1 };
    expect(people(r)).toBe(8);
    expect(checks(r, [], S).guestError).toBe('');
  });
  it('refuse huit adultes', () =>
    expect(checks({ ...blank('2026-12-01', S), adults: 8 }, [], S).guestError).not.toBe(''));
  it('autorise la rotation', () =>
    expect(checks({ ...blank('2026-12-06', S), end: '2026-12-08' }, [seed[0]], S).dateError).toBe(
      '',
    ));
  it('refuse un chevauchement', () =>
    expect(checks(blank('2026-12-04', S), seed, S).dateError).not.toBe(''));
});
it('affiche toutes les réservations en conflit avec leurs horaires', () => {
  const msg = checks(
    { ...blank('2026-12-05', S), end: '2026-12-08' },
    [seed[1], seed[0]],
    S,
  ).dateError;
  expect(msg).toContain('4 décembre 2026 à 16:00');
  expect(msg).toContain('9 décembre 2026 à 11:00');
  expect(msg.indexOf('Martin')).toBeLessThan(msg.indexOf('Dupont'));
});
it('refuse un séjour d’une nuit', () =>
  expect(checks({ ...blank('2026-12-01', S), end: '2026-12-02' }, [], S).dateError).toBe(
    'Le séjour doit durer au moins deux nuits.',
  ));

describe('Paramètres explicites (AUD-09)', () => {
  it('applique les paramètres reçus sans dépendre de l’état global', () => {
    const strict = { ...defaults, adults: 4, minNights: 3, arrival: '17:00' };
    expect(legacySettings).toEqual(defaults);
    expect(checks({ ...blank('2027-01-10', S), adults: 5 }, [], strict).guestError).not.toBe('');
    expect(minimumDeparture('2027-01-10', strict)).toBe('2027-01-13');
    expect(blank('2027-01-10', strict)).toMatchObject({ arrival: '17:00', end: '2027-01-13' });
    expect(legacySettings).toEqual(defaults);
  });

  it('se replie sur la variable globale pour les scripts historiques en JavaScript', () => {
    const legacyChecks = checks as unknown as (
      r: Booking,
      all: Booking[],
    ) => ReturnType<typeof checks>;
    expect(legacyChecks({ ...blank('2026-12-01', S), adults: 8 }, [])).toMatchObject({
      guestError: expect.stringContaining('Capacité maximale'),
    });
  });
});

describe('Réservations existantes après changement des paramètres (AUD-14)', () => {
  // Thomas : 5 adultes, 2 enfants, 4 nuits, sans véhicule renseigné.
  const all = () => structuredClone(seed);
  const thomas = (bookings: Booking[]) => bookings.find((r) => r.name === 'Thomas')!;
  const rules = (s: Partial<Settings>): Settings => ({ ...structuredClone(defaults), ...s });

  it('autorise l’ajout d’une note malgré un maximum d’adultes réduit', () => {
    const bookings = all();
    expect(
      canSave({ ...thomas(bookings), notes: 'Arrivée tardive' }, bookings, rules({ adults: 4 })),
    ).toBe(true);
  });

  it('autorise l’ajout d’une note malgré une capacité réduite', () => {
    const bookings = all();
    const s = rules({ capacity: 6, adults: 6, children: 6 });
    expect(canSave({ ...thomas(bookings), reference: 'ABC' }, bookings, s)).toBe(true);
  });

  it('applique la capacité actuelle si les voyageurs sont modifiés', () => {
    const bookings = all();
    const s = rules({ adults: 4 });
    expect(checks({ ...thomas(bookings), adults: 6 }, bookings, s).guestError).not.toBe('');
    expect(checks({ ...thomas(bookings), adults: 4 }, bookings, s).guestError).toBe('');
  });

  it('autorise une note malgré une durée minimale relevée, mais pas un changement de dates', () => {
    const bookings = all();
    const r = thomas(bookings);
    const s = rules({ minNights: 5 });
    expect(canSave({ ...r, notes: 'Note' }, bookings, s)).toBe(true);
    expect(checks({ ...r, end: '2026-12-26' }, bookings, s).dateError).toContain('5 nuit(s)');
  });

  it('autorise une note sur un chevauchement importé, mais pas un déplacement en conflit', () => {
    const bookings = all();
    const imported = { ...bookings[0], id: 'import', name: 'Importé', notes: '' };
    bookings.push(imported);
    expect(canSave({ ...imported, notes: 'Note' }, bookings, S)).toBe(true);
    expect(checks({ ...imported, arrival: '17:00' }, bookings, S).dateError).toContain('Martin');
  });

  it('conserve un nombre de véhicules historique supérieur au maximum actuel', () => {
    const bookings = all();
    const r = { ...thomas(bookings), vehicleCount: 4 };
    bookings[bookings.indexOf(thomas(bookings))] = r;
    const s = rules({ vehicles: 2 });
    expect(canSave({ ...r, notes: 'Note' }, bookings, s)).toBe(true);
    expect(canSave({ ...r, vehicleCount: 3 }, bookings, s)).toBe(false);
  });

  it('vérifie toujours le format et les règles d’une nouvelle réservation', () => {
    const s = rules({ adults: 4 });
    expect(checks({ ...blank('2027-01-10', S), adults: 5 }, all(), s).guestError).not.toBe('');
    const r = thomas(all());
    expect(checks({ ...r, adults: -1 }, all(), s).guestError).not.toBe('');
    expect(checks({ ...r, arrival: '25:00' }, all(), s).dateError).not.toBe('');
  });
});
