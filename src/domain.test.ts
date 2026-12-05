import { describe, it, expect } from 'vitest';
import { blank, checks, people, seed } from './domain';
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
