import { describe, expect, it } from 'vitest';
import { minutesBetween, wallClock, zonedInstant } from './clock';
import { type Booking, rotationMinutes, seed, staySituation } from './domain';

describe('horloge de l’hébergement (AUD-04)', () => {
  it('donne l’heure de Paris quel que soit le fuseau de l’appareil', () => {
    expect(wallClock(new Date('2026-12-03T17:30:00Z'))).toEqual({
      date: '2026-12-03',
      time: '18:30',
    });
    expect(wallClock(new Date('2026-07-01T10:00:00Z'))).toEqual({
      date: '2026-07-01',
      time: '12:00',
    });
    // Changement de jour : 23:30 UTC le 31 décembre correspond à 00:30 le 1er janvier à Paris.
    expect(wallClock(new Date('2026-12-31T23:30:00Z'))).toEqual({
      date: '2027-01-01',
      time: '00:30',
    });
    expect(wallClock(new Date('2026-12-03T17:30:00Z'), 'America/New_York')).toEqual({
      date: '2026-12-03',
      time: '12:30',
    });
  });

  it('convertit une heure murale en instant, hiver comme été', () => {
    expect(new Date(zonedInstant('2026-12-03T18:30')).toISOString()).toBe(
      '2026-12-03T17:30:00.000Z',
    );
    expect(new Date(zonedInstant('2026-07-01T12:00')).toISOString()).toBe(
      '2026-07-01T10:00:00.000Z',
    );
  });

  it('compte les durées réelles les nuits de changement d’heure', () => {
    // Passage à l'heure d'été (29 mars 2026, 02:00 → 03:00) : journée de 23 heures.
    expect(minutesBetween('2026-03-28T16:00', '2026-03-29T16:00')).toBe(23 * 60);
    expect(minutesBetween('2026-03-29T01:30', '2026-03-29T03:30')).toBe(60);
    // Passage à l'heure d'hiver (25 octobre 2026, 03:00 → 02:00) : journée de 25 heures.
    expect(minutesBetween('2026-10-24T16:00', '2026-10-25T16:00')).toBe(25 * 60);
    // Jour ordinaire.
    expect(minutesBetween('2026-12-06T12:00', '2026-12-06T16:00')).toBe(240);
  });

  it('applique ces durées au temps de préparation entre deux séjours', () => {
    const r = { ...seed[0], end: '2026-10-24', departure: '11:00' } as Booking;
    const s = { ...seed[1], start: '2026-10-25', arrival: '16:00' } as Booking;
    expect(rotationMinutes(r, s)).toBe(30 * 60);
    expect(rotationMinutes(seed[0], seed[1])).toBe(240);
  });

  it('calcule le temps restant avant l’arrivée suivante', () => {
    const { remainingMinutes } = staySituation(seed, '2026-12-06T13:00');
    expect(remainingMinutes).toBe(180);
  });
});
