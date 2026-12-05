import { afterEach, describe, it, expect } from 'vitest';
import { blank, canSave, checks, people, seed, type Booking } from './domain';
import { applySettings, defaults } from './settings';
describe('Réservations', () => {
  it('exclut les bébés de la capacité', () => {
    const r = { ...blank('2026-12-01'), adults: 7, children: 1, babies: 1 };
    expect(people(r)).toBe(8);
    expect(checks(r, []).guestError).toBe('');
  });
  it('refuse huit adultes', () =>
    expect(checks({ ...blank('2026-12-01'), adults: 8 }, []).guestError).not.toBe(''));
  it('autorise la rotation', () =>
    expect(checks({ ...blank('2026-12-06'), end: '2026-12-08' }, [seed[0]]).dateError).toBe(''));
  it('refuse un chevauchement', () =>
    expect(checks(blank('2026-12-04'), seed).dateError).not.toBe(''));
});
it('affiche toutes les réservations en conflit avec leurs horaires', () => {
  const msg = checks({ ...blank('2026-12-05'), end: '2026-12-08' }, [seed[1], seed[0]]).dateError;
  expect(msg).toContain('4 décembre 2026 à 16:00');
  expect(msg).toContain('9 décembre 2026 à 11:00');
  expect(msg.indexOf('Martin')).toBeLessThan(msg.indexOf('Dupont'));
});
it('refuse un séjour d’une nuit', () =>
  expect(checks({ ...blank('2026-12-01'), end: '2026-12-02' }, []).dateError).toBe(
    'Le séjour doit durer au moins deux nuits.',
  ));

describe('Réservations existantes après changement des paramètres (AUD-14)', () => {
  // Thomas : 5 adultes, 2 enfants, 4 nuits, sans véhicule renseigné.
  const all = () => structuredClone(seed);
  const thomas = (bookings: Booking[]) => bookings.find((r) => r.name === 'Thomas')!;
  const rules = (s: Partial<typeof defaults>) =>
    applySettings({ ...structuredClone(defaults), ...s });
  afterEach(() => applySettings(structuredClone(defaults)));

  it('autorise l’ajout d’une note malgré un maximum d’adultes réduit', () => {
    rules({ adults: 4 });
    const bookings = all();
    expect(canSave({ ...thomas(bookings), notes: 'Arrivée tardive' }, bookings)).toBe(true);
  });

  it('autorise l’ajout d’une note malgré une capacité réduite', () => {
    rules({ capacity: 6, adults: 6, children: 6 });
    const bookings = all();
    expect(canSave({ ...thomas(bookings), reference: 'ABC' }, bookings)).toBe(true);
  });

  it('applique la capacité actuelle si les voyageurs sont modifiés', () => {
    rules({ adults: 4 });
    const bookings = all();
    expect(checks({ ...thomas(bookings), adults: 6 }, bookings).guestError).not.toBe('');
    expect(checks({ ...thomas(bookings), adults: 4 }, bookings).guestError).toBe('');
  });

  it('autorise une note malgré une durée minimale relevée, mais pas un changement de dates', () => {
    rules({ minNights: 5 });
    const bookings = all();
    const r = thomas(bookings);
    expect(canSave({ ...r, notes: 'Note' }, bookings)).toBe(true);
    expect(checks({ ...r, end: '2026-12-26' }, bookings).dateError).toContain('5 nuit(s)');
  });

  it('autorise une note sur un chevauchement importé, mais pas un déplacement en conflit', () => {
    const bookings = all();
    const imported = { ...bookings[0], id: 'import', name: 'Importé', notes: '' };
    bookings.push(imported);
    expect(canSave({ ...imported, notes: 'Note' }, bookings)).toBe(true);
    expect(checks({ ...imported, arrival: '17:00' }, bookings).dateError).toContain('Martin');
  });

  it('conserve un nombre de véhicules historique supérieur au maximum actuel', () => {
    const bookings = all();
    const r = { ...thomas(bookings), vehicleCount: 4 };
    bookings[bookings.indexOf(thomas(bookings))] = r;
    rules({ vehicles: 2 });
    expect(canSave({ ...r, notes: 'Note' }, bookings)).toBe(true);
    expect(canSave({ ...r, vehicleCount: 3 }, bookings)).toBe(false);
  });

  it('vérifie toujours le format et les règles d’une nouvelle réservation', () => {
    rules({ adults: 4 });
    expect(checks({ ...blank('2027-01-10'), adults: 5 }, all()).guestError).not.toBe('');
    const r = thomas(all());
    expect(checks({ ...r, adults: -1 }, all()).guestError).not.toBe('');
    expect(checks({ ...r, arrival: '25:00' }, all()).dateError).not.toBe('');
  });
});
