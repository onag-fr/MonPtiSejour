import { describe, expect, it } from 'vitest';
import {
  allocate,
  centsToInput,
  formatEuros,
  formatPercent,
  parseEuros,
  parsePercent,
  percentOf,
  rateToInput,
} from './money';

describe('montants en centimes (A1)', () => {
  it('calcule un pourcentage arrondi au centime le plus proche', () => {
    expect(percentOf(49700, 1500)).toBe(7455); // 15 % de 497 €
    expect(percentOf(49700, 1550)).toBe(7704); // 77,035 → 77,04 (0,5 vers le haut)
    expect(percentOf(1, 5000)).toBe(1); // 0,5 centime → 1
    expect(percentOf(1, 4999)).toBe(0);
    expect(percentOf(-49700, 1550)).toBe(-7704);
    expect(percentOf(0, 1550)).toBe(0);
  });

  it('répartit un montant sans perdre de centime', () => {
    expect(allocate(1000, [1, 1, 1])).toEqual([334, 333, 333]);
    expect(allocate(100, [1, 2])).toEqual([33, 67]);
    expect(allocate(-1000, [1, 1, 1])).toEqual([-334, -333, -333]);
    expect(allocate(7, [0, 0])).toEqual([4, 3]);
    expect(allocate(5, [])).toEqual([]);
    for (const [total, weights] of [
      [49700, [12900, 14900, 14900]],
      [1, [1, 1, 1, 1]],
      [99999, [3, 7, 11, 13]],
    ] as [number, number[]][])
      expect(allocate(total, weights).reduce((a, b) => a + b, 0)).toBe(total);
  });

  it('affiche et saisit les montants au format français', () => {
    expect(formatEuros(49700)).toBe('497,00\u00a0€');
    expect(formatEuros(123456)).toBe('1\u00a0234,56\u00a0€');
    expect(formatPercent(1550)).toBe('15,5\u00a0%');
    expect(parseEuros('129')).toBe(12900);
    expect(parseEuros('129,5')).toBe(12950);
    expect(parseEuros(' 1 234,56 € ')).toBe(123456);
    expect(parseEuros('0')).toBe(0);
    expect(parseEuros('')).toBeNull();
    expect(parseEuros('-10')).toBe(-1000);
    for (const bad of ['12,345', 'abc', '1,2,3', '--1']) expect(parseEuros(bad)).toBeUndefined();
    expect(parsePercent('15,5 %')).toBe(1550);
    expect(parsePercent('')).toBeNull();
    expect(parsePercent('-1')).toBeUndefined();
    expect(centsToInput(12900)).toBe('129');
    expect(centsToInput(12950)).toBe('129,50');
    expect(centsToInput(null)).toBe('');
  });
});

describe('affichage des taux', () => {
  it('retire les zéros superflus', () => {
    expect([1550, 1500, 0, 1225, 1205, 10000].map(rateToInput)).toEqual([
      '15,5',
      '15',
      '0',
      '12,25',
      '12,05',
      '100',
    ]);
    expect(rateToInput(null)).toBe('');
  });
});
