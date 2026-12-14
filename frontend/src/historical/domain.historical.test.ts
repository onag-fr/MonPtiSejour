/* eslint-disable @typescript-eslint/no-explicit-any */
// Migration fidèle de scripts/test-domain.cjs (64 cas, AUD-23, V0.2.8.6). Les corps des cas sont
// repris à l'identique ; seules les fonctions dépendant des paramètres sont enveloppées pour
// recevoir explicitement les paramètres initiaux, comme le faisait la variable globale.
import { assert, describe, expect, it } from 'vitest';
import * as domain from '@monptisejour/shared/domain';
import { defaults } from '@monptisejour/shared/settings';

const S = defaults;
const {
  guests,
  vehicleLabel,
  people,
  status,
  relativeDate,
  seed,
  nights,
  rotationMinutes,
  nextDay,
  upcomingEvents,
  nightLabel,
  dateOccupancy,
} = domain;
const calendarSegment = (r: any, week: string): any => domain.calendarSegment(r, week);
const formatPreparationDuration = (m: any) => domain.formatPreparationDuration(m);
const staySituation = (all: any[], now: string): any => domain.staySituation(all, now);
const blank = (d: string) => domain.blank(d, S);
const checks = (r: any, all: any[]) => domain.checks(r, all, S);
const canSave = (r: any, all: any[]) => domain.canSave(r, all, S);
const monthMetrics = (all: any[], y: number, m: number) => domain.monthMetrics(all, y, m, S);
const minimumDeparture = (d: string) => domain.minimumDeparture(d, S);
const departureAfterArrivalChange = (a: string, b: string) =>
  domain.departureAfterArrivalChange(a, b, S);
const selectableDate = (d: string, kind: 'arrival' | 'departure', r: any, all: any[]) =>
  domain.selectableDate(d, kind, r, all, S);
const changeArrivalDate = (d: string, r: any, all: any[]) => domain.changeArrivalDate(d, r, all, S);

const r = { ...blank('2026-12-06'), name: 'Test', platform: 'Direct' };
const cases: [string, () => void][] = [
  ['rotation', () => assert.strictEqual(checks(r, [seed[0]]).dateError, '')],
  ['overlap', () => assert.ok(checks({ ...r, arrival: '11:45' }, [seed[0]]).dateError)],
  [
    'exact boundary',
    () => assert.strictEqual(checks({ ...r, arrival: '12:00' }, [seed[0]]).dateError, ''),
  ],
  [
    'babies excluded',
    () => assert.strictEqual(people({ ...r, adults: 7, children: 1, babies: 2 }), 8),
  ],
  [
    'capacity',
    () =>
      assert.strictEqual(checks({ ...r, adults: 7, children: 1, babies: 2 }, []).guestError, ''),
  ],
  ['adult limit', () => assert.ok(checks({ ...r, adults: 8 }, []).guestError)],
  ['total limit', () => assert.ok(checks({ ...r, adults: 7, children: 2 }, []).guestError)],
  ['invalid date', () => assert.ok(checks({ ...r, start: '2026-02-30' }, []).dateError)],
  ['invalid time', () => assert.ok(checks({ ...r, arrival: '25:00' }, []).dateError)],
  ['required platform', () => assert.strictEqual(canSave({ ...r, platform: '' }, []), false)],
  ['valid save', () => assert.strictEqual(canSave(r, [seed[0]]), true)],
  ['status arrival', () => assert.strictEqual(status(r, '2026-12-06T16:00'), 'current')],
  ['status departure', () => assert.strictEqual(status(r, '2026-12-08T11:00'), 'past')],
  ['tomorrow', () => assert.strictEqual(relativeDate('2026-12-07', '2026-12-06'), 'Demain')],
  ['nights', () => assert.strictEqual(nights(r), 2)],
  ['edit self', () => assert.strictEqual(checks(seed[0], seed).dateError, '')],
];
cases.push(
  [
    'month metrics',
    () => {
      const m = monthMetrics(seed, 2026, 11);
      assert.strictEqual(m.used, 13);
      assert.strictEqual(m.free, 18);
      assert.strictEqual(m.monthly.length, 5);
    },
  ],
  [
    'cross month',
    () =>
      assert.strictEqual(
        monthMetrics([{ ...r, start: '2026-11-29', end: '2026-12-02' }], 2026, 11).used,
        1,
      ),
  ],
  ['empty month', () => assert.strictEqual(monthMetrics([], 2026, 1).free, 28)],
  ['rotation minutes', () => assert.strictEqual(rotationMinutes(seed[0], seed[1]), 240)],
  ['year boundary', () => assert.strictEqual(nextDay('2026-12-31'), '2027-01-01')],
  ['leap day', () => assert.strictEqual(nextDay('2028-02-28'), '2028-02-29')],
  ['blank name', () => assert.strictEqual(canSave({ ...r, name: '  ' }, []), false)],
  ['same day stay', () => assert.ok(checks({ ...r, end: r.start }, []).dateError)],
  ['negative babies', () => assert.ok(checks({ ...r, babies: -1 }, []).guestError)],
);
cases.push(
  [
    'chronological events',
    () => {
      const e = upcomingEvents(seed, '2026-12-04T18:30');
      assert.deepEqual(
        e.slice(0, 2).map((x) => [x.kind, x.r.name]),
        [
          ['departure', 'Martin'],
          ['arrival', 'Dupont'],
        ],
      );
    },
  ],
  [
    'past events excluded',
    () => assert.strictEqual(upcomingEvents(seed, '2026-12-06T12:00')[0].kind, 'arrival'),
  ],
  ['empty events', () => assert.deepEqual(upcomingEvents([], '2026-12-04T18:30'), [])],
  [
    'departure before simultaneous arrival',
    () =>
      assert.deepEqual(
        upcomingEvents([seed[0], { ...seed[1], arrival: '12:00' }], '2026-12-04T18:30')
          .slice(0, 2)
          .map((x) => x.kind),
        ['departure', 'arrival'],
      ),
  ],
);
cases.push(
  [
    'conflict dates and hours',
    () =>
      assert.strictEqual(
        checks({ ...r, arrival: '11:45' }, [seed[0]]).dateError,
        'Chevauchement avec la réservation de Martin.\nArrivée : 4 décembre 2026 à 16:00\nDépart : 6 décembre 2026 à 12:00',
      ),
  ],
  [
    'multiple conflicts sorted',
    () => {
      const msg = checks({ ...r, start: '2026-12-05', end: '2026-12-08' }, [
        seed[1],
        seed[0],
      ]).dateError;
      assert.ok(
        msg.includes('Martin') &&
          msg.includes('Dupont') &&
          msg.indexOf('Martin') < msg.indexOf('Dupont'),
      );
      assert.ok(msg.includes('9 décembre 2026 à 11:00'));
    },
  ],
  [
    'conflict blocks save',
    () => assert.strictEqual(canSave({ ...r, arrival: '11:45' }, seed), false),
  ],
  [
    'invalid date takes precedence',
    () =>
      assert.strictEqual(
        checks({ ...r, start: '2026-02-30' }, seed).dateError,
        'Renseigner des dates et horaires valides.',
      ),
  ],
);
cases.push(
  [
    'calendar one night',
    () =>
      assert.deepEqual(
        calendarSegment({ ...r, start: '2026-12-01', end: '2026-12-02' }, '2026-11-30'),
        { left: 3, right: 5, arrival: true, departure: true },
      ),
  ],
  [
    'calendar cross week',
    () => {
      assert.deepEqual(calendarSegment(seed[1], '2026-11-30'), {
        left: 13,
        right: 14,
        arrival: true,
        departure: false,
      });
      assert.deepEqual(calendarSegment(seed[1], '2026-12-07'), {
        left: 0,
        right: 5,
        arrival: false,
        departure: true,
      });
    },
  ],
  ['calendar outside', () => assert.strictEqual(calendarSegment(seed[0], '2026-12-14'), null)],
  [
    'calendar rotation',
    () =>
      assert.strictEqual(
        calendarSegment(seed[0], '2026-11-30').right,
        calendarSegment(seed[1], '2026-11-30').left,
      ),
  ],
);
cases.push(
  [
    'minimum two nights',
    () =>
      assert.strictEqual(
        checks({ ...r, end: nextDay(r.start) }, []).dateError,
        'Le séjour doit durer au moins deux nuits.',
      ),
  ],
  ['two nights valid', () => assert.strictEqual(checks(r, []).dateError, '')],
  ['minimum across year', () => assert.strictEqual(minimumDeparture('2026-12-31'), '2027-01-02')],
  [
    'arrival change preserves valid departure',
    () => assert.strictEqual(departureAfterArrivalChange('2026-12-06', '2026-12-10'), '2026-12-10'),
  ],
  [
    'arrival change resets invalid departure',
    () => assert.strictEqual(departureAfterArrivalChange('2026-12-09', '2026-12-10'), '2026-12-11'),
  ],
);
cases.push(
  [
    'available next stay',
    () => assert.strictEqual(staySituation(seed, '2026-12-03T18:30').next.name, 'Martin'),
  ],
  [
    'occupied stay',
    () => assert.strictEqual(staySituation(seed, '2026-12-04T18:30').current.name, 'Martin'),
  ],
  [
    'rotation remaining',
    () => {
      const x = staySituation(seed, '2026-12-06T13:15');
      assert.strictEqual(x.turn.s.name, 'Dupont');
      assert.strictEqual(x.remainingMinutes, 165);
    },
  ],
  [
    'no future stay',
    () => assert.strictEqual(staySituation(seed, '2027-01-01T00:00').next, undefined),
  ],
  [
    'night plural',
    () => {
      assert.strictEqual(nightLabel(1), '1 nuit');
      assert.strictEqual(nightLabel(2), '2 nuits');
    },
  ],
);
cases.push(
  [
    'occupied arrival half',
    () => assert.deepEqual(dateOccupancy('2026-12-04', r, seed), { am: false, pm: true }),
  ],
  [
    'occupied departure half',
    () => assert.deepEqual(dateOccupancy('2026-12-09', r, seed), { am: true, pm: false }),
  ],
  [
    'rotation full day',
    () => assert.deepEqual(dateOccupancy('2026-12-06', r, seed), { am: true, pm: true }),
  ],
  [
    'edit excludes self',
    () => assert.deepEqual(dateOccupancy('2026-12-04', seed[0], seed), { am: false, pm: false }),
  ],
  [
    'arrival two nights blocked',
    () => assert.strictEqual(selectableDate('2026-12-03', 'arrival', r, seed), false),
  ],
  [
    'arrival after departure',
    () => assert.strictEqual(selectableDate('2026-12-09', 'arrival', r, seed), true),
  ],
  [
    'arrival incompatible time',
    () =>
      assert.strictEqual(
        selectableDate('2026-12-09', 'arrival', { ...r, arrival: '10:00' }, seed),
        false,
      ),
  ],
  [
    'departure before arrival',
    () =>
      assert.strictEqual(
        selectableDate('2026-12-11', 'departure', { ...r, start: '2026-12-09' }, seed),
        true,
      ),
  ],
  [
    'departure across booking',
    () =>
      assert.strictEqual(
        selectableDate('2026-12-14', 'departure', { ...r, start: '2026-12-09' }, seed),
        false,
      ),
  ],
  [
    'arrival resets conflicting end',
    () =>
      assert.strictEqual(
        changeArrivalDate('2026-12-09', { ...r, end: '2026-12-15' }, seed).end,
        '2026-12-11',
      ),
  ],
);
cases.push(
  [
    'guest summary',
    () =>
      assert.strictEqual(
        guests({ ...r, adults: 2, children: 2, babies: 1 }),
        '4 voyageurs (2 adultes, 2 enfants, 1 bébé)',
      ),
  ],
  [
    'guest singular',
    () =>
      assert.strictEqual(
        guests({ ...r, adults: 1, children: 0, babies: 0 }),
        '1 voyageur (1 adulte)',
      ),
  ],
  [
    'vehicle unknown and zero',
    () => {
      assert.strictEqual(vehicleLabel(r), 'À définir');
      assert.strictEqual(vehicleLabel({ ...r, vehicleCount: 0 }), '0 véhicules');
    },
  ],
  [
    'vehicle bounds',
    () => {
      assert.strictEqual(canSave({ ...r, vehicleCount: 5 }, []), true);
      assert.strictEqual(canSave({ ...r, vehicleCount: 6 }, []), false);
    },
  ],
  [
    'reservation breakdown',
    () =>
      assert.deepEqual(
        monthMetrics(seed, 2026, 11).reservationCounts.map((x) => x.n),
        [2, 2, 1],
      ),
  ],
);
cases.push(
  [
    'preparation duration',
    () => {
      for (const [m, label] of [
        [0, '0 minutes'],
        [1, '1 minute'],
        [45, '45 minutes'],
        [60, '1 heure'],
        [240, '4 heures'],
        [150, '2 h 30 min'],
      ])
        assert.strictEqual(formatPreparationDuration(m), label);
    },
  ],
  [
    'future reservations only',
    () =>
      assert.deepEqual(
        seed.filter((r) => status(r, '2026-12-04T16:00') === 'future').map((r) => r.id),
        seed.slice(1).map((r) => r.id),
      ),
  ],
);

describe('scripts/test-domain.cjs (historique)', () => {
  it('conserve les 64 cas', () => expect(cases).toHaveLength(64));
  for (const [name, test] of cases) it(name, test);
});
