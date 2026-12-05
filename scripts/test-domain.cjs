const { execFileSync } = require('node:child_process');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const assert = require('node:assert/strict');
const dir = mkdtempSync(join(tmpdir(), 'lcds-'));
try {
  execFileSync(
    process.execPath,
    [
      require.resolve('typescript/bin/tsc'),
      'src/domain.ts',
      '--strict',
      '--target',
      'ES2022',
      '--module',
      'commonjs',
      '--outDir',
      dir,
    ],
    { stdio: 'inherit' },
  );
  const {
    formatPreparationDuration,
    guests,
    vehicleLabel,
    blank,
    checks,
    people,
    canSave,
    status,
    relativeDate,
    seed,
    nights,
    monthMetrics,
    rotationMinutes,
    nextDay,
    upcomingEvents,
    calendarSegment,
    minimumDeparture,
    departureAfterArrivalChange,
    nightLabel,
    staySituation,
    dateOccupancy,
    selectableDate,
    changeArrivalDate,
  } = require(join(dir, 'domain.js'));
  const r = { ...blank('2026-12-06'), name: 'Test', platform: 'Direct' };
  const cases = [
    ['rotation', () => assert.equal(checks(r, [seed[0]]).dateError, '')],
    ['overlap', () => assert.ok(checks({ ...r, arrival: '11:45' }, [seed[0]]).dateError)],
    [
      'exact boundary',
      () => assert.equal(checks({ ...r, arrival: '12:00' }, [seed[0]]).dateError, ''),
    ],
    ['babies excluded', () => assert.equal(people({ ...r, adults: 7, children: 1, babies: 2 }), 8)],
    [
      'capacity',
      () => assert.equal(checks({ ...r, adults: 7, children: 1, babies: 2 }, []).guestError, ''),
    ],
    ['adult limit', () => assert.ok(checks({ ...r, adults: 8 }, []).guestError)],
    ['total limit', () => assert.ok(checks({ ...r, adults: 7, children: 2 }, []).guestError)],
    ['invalid date', () => assert.ok(checks({ ...r, start: '2026-02-30' }, []).dateError)],
    ['invalid time', () => assert.ok(checks({ ...r, arrival: '25:00' }, []).dateError)],
    ['required platform', () => assert.equal(canSave({ ...r, platform: '' }, []), false)],
    ['valid save', () => assert.equal(canSave(r, [seed[0]]), true)],
    ['status arrival', () => assert.equal(status(r, '2026-12-06T16:00'), 'current')],
    ['status departure', () => assert.equal(status(r, '2026-12-08T11:00'), 'past')],
    ['tomorrow', () => assert.equal(relativeDate('2026-12-07', '2026-12-06'), 'Demain')],
    ['nights', () => assert.equal(nights(r), 2)],
    ['edit self', () => assert.equal(checks(seed[0], seed).dateError, '')],
  ];
  cases.push(
    [
      'month metrics',
      () => {
        const m = monthMetrics(seed, 2026, 11);
        assert.equal(m.used, 13);
        assert.equal(m.free, 18);
        assert.equal(m.monthly.length, 5);
      },
    ],
    [
      'cross month',
      () =>
        assert.equal(
          monthMetrics([{ ...r, start: '2026-11-29', end: '2026-12-02' }], 2026, 11).used,
          1,
        ),
    ],
    ['empty month', () => assert.equal(monthMetrics([], 2026, 1).free, 28)],
    ['rotation minutes', () => assert.equal(rotationMinutes(seed[0], seed[1]), 240)],
    ['year boundary', () => assert.equal(nextDay('2026-12-31'), '2027-01-01')],
    ['leap day', () => assert.equal(nextDay('2028-02-28'), '2028-02-29')],
    ['blank name', () => assert.equal(canSave({ ...r, name: '  ' }, []), false)],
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
      () => assert.equal(upcomingEvents(seed, '2026-12-06T12:00')[0].kind, 'arrival'),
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
        assert.equal(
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
    ['conflict blocks save', () => assert.equal(canSave({ ...r, arrival: '11:45' }, seed), false)],
    [
      'invalid date takes precedence',
      () =>
        assert.equal(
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
    ['calendar outside', () => assert.equal(calendarSegment(seed[0], '2026-12-14'), null)],
    [
      'calendar rotation',
      () =>
        assert.equal(
          calendarSegment(seed[0], '2026-11-30').right,
          calendarSegment(seed[1], '2026-11-30').left,
        ),
    ],
  );
  cases.push(
    [
      'minimum two nights',
      () =>
        assert.equal(
          checks({ ...r, end: nextDay(r.start) }, []).dateError,
          'Le séjour doit durer au moins deux nuits.',
        ),
    ],
    ['two nights valid', () => assert.equal(checks(r, []).dateError, '')],
    ['minimum across year', () => assert.equal(minimumDeparture('2026-12-31'), '2027-01-02')],
    [
      'arrival change preserves valid departure',
      () => assert.equal(departureAfterArrivalChange('2026-12-06', '2026-12-10'), '2026-12-10'),
    ],
    [
      'arrival change resets invalid departure',
      () => assert.equal(departureAfterArrivalChange('2026-12-09', '2026-12-10'), '2026-12-11'),
    ],
  );
  cases.push(
    [
      'available next stay',
      () => assert.equal(staySituation(seed, '2026-12-03T18:30').next.name, 'Martin'),
    ],
    [
      'occupied stay',
      () => assert.equal(staySituation(seed, '2026-12-04T18:30').current.name, 'Martin'),
    ],
    [
      'rotation remaining',
      () => {
        const x = staySituation(seed, '2026-12-06T13:15');
        assert.equal(x.turn.s.name, 'Dupont');
        assert.equal(x.remainingMinutes, 165);
      },
    ],
    ['no future stay', () => assert.equal(staySituation(seed, '2027-01-01T00:00').next, undefined)],
    [
      'night plural',
      () => {
        assert.equal(nightLabel(1), '1 nuit');
        assert.equal(nightLabel(2), '2 nuits');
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
      () => assert.equal(selectableDate('2026-12-03', 'arrival', r, seed), false),
    ],
    [
      'arrival after departure',
      () => assert.equal(selectableDate('2026-12-09', 'arrival', r, seed), true),
    ],
    [
      'arrival incompatible time',
      () =>
        assert.equal(
          selectableDate('2026-12-09', 'arrival', { ...r, arrival: '10:00' }, seed),
          false,
        ),
    ],
    [
      'departure before arrival',
      () =>
        assert.equal(
          selectableDate('2026-12-11', 'departure', { ...r, start: '2026-12-09' }, seed),
          true,
        ),
    ],
    [
      'departure across booking',
      () =>
        assert.equal(
          selectableDate('2026-12-14', 'departure', { ...r, start: '2026-12-09' }, seed),
          false,
        ),
    ],
    [
      'arrival resets conflicting end',
      () =>
        assert.equal(
          changeArrivalDate('2026-12-09', { ...r, end: '2026-12-15' }, seed).end,
          '2026-12-11',
        ),
    ],
  );
  cases.push(
    [
      'guest summary',
      () =>
        assert.equal(
          guests({ ...r, adults: 2, children: 2, babies: 1 }),
          '4 voyageurs (2 adultes, 2 enfants, 1 bébé)',
        ),
    ],
    [
      'guest singular',
      () =>
        assert.equal(guests({ ...r, adults: 1, children: 0, babies: 0 }), '1 voyageur (1 adulte)'),
    ],
    [
      'vehicle unknown and zero',
      () => {
        assert.equal(vehicleLabel(r), 'À définir');
        assert.equal(vehicleLabel({ ...r, vehicleCount: 0 }), '0 véhicules');
      },
    ],
    [
      'vehicle bounds',
      () => {
        assert.equal(canSave({ ...r, vehicleCount: 5 }, []), true);
        assert.equal(canSave({ ...r, vehicleCount: 6 }, []), false);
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
          assert.equal(formatPreparationDuration(m), label);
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
  for (const [name, test] of cases) {
    test();
    console.log('PASS ' + name);
  }
  console.log(`${cases.length} tests passed`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
