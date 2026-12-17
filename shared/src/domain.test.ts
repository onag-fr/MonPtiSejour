import { describe, it, expect } from 'vitest';
import {
  blank,
  canSave,
  changeArrivalDate,
  checks,
  fmt,
  minimumDeparture,
  people,
  staySituation,
  relativeDate,
  saveIssues,
  seed,
  selectableDate,
  upcomingEvents,
  vehicleLabel,
  type Booking,
} from './domain';
import { defaults, type Settings } from './settings';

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
  it('applique les paramètres reçus', () => {
    const strict = { ...defaults, adults: 4, minNights: 3, arrival: '17:00' };
    expect(checks({ ...blank('2027-01-10', S), adults: 5 }, [], strict).guestError).not.toBe('');
    expect(minimumDeparture('2027-01-10', strict)).toBe('2027-01-13');
    expect(blank('2027-01-10', strict)).toMatchObject({ arrival: '17:00', end: '2027-01-13' });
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

describe('cas complémentaires (couverture AUD-23)', () => {
  const r = { ...blank('2026-12-20', S), name: 'Test', platform: 'Direct' };

  it('formate les dates avec ou sans année', () => {
    expect(fmt('2026-12-20')).toBe('20 décembre');
    expect(fmt('2026-12-20', true)).toBe('20 décembre 2026');
  });

  it('accorde le libellé des véhicules', () => {
    expect(vehicleLabel({ ...r, vehicleCount: 1 })).toBe('1 véhicule');
    expect(vehicleLabel({ ...r, vehicleCount: 3 })).toBe('3 véhicules');
  });

  it('refuse une plateforme désactivée pour une nouvelle réservation, pas pour une existante', () => {
    const s = {
      ...defaults,
      platforms: defaults.platforms.map((p) => ({ ...p, active: p.id !== 'Direct' })),
    };
    expect(canSave(r, [], s)).toBe(false);
    const existing = { ...r, id: 'x' };
    expect(canSave({ ...existing, notes: 'Note' }, [existing], s)).toBe(true);
    expect(canSave({ ...r, optionIds: undefined }, [], defaults)).toBe(true);
  });

  it('exprime les dates relatives', () => {
    expect(relativeDate('2026-12-20', '2026-12-20')).toBe('Aujourd’hui');
    expect(relativeDate('2026-12-23', '2026-12-20')).toBe('Dans 3 jours');
    expect(relativeDate('2026-12-18', '2026-12-20')).toBe('18 décembre');
  });

  it('ordonne les événements simultanés', () => {
    const a = { ...r, id: '10', start: '2026-12-20', end: '2026-12-22' };
    const b = { ...r, id: '9', start: '2026-12-20', end: '2026-12-22' };
    expect(upcomingEvents([a, b], '2026-12-19T00:00').map((e) => [e.kind, e.r.id])).toEqual([
      ['arrival', '9'],
      ['arrival', '10'],
      ['departure', '9'],
      ['departure', '10'],
    ]);
    const leaving = { ...r, id: 'l', start: '2026-12-18', end: '2026-12-20', departure: '16:00' };
    expect(
      upcomingEvents([a, leaving], '2026-12-19T00:00')
        .slice(0, 2)
        .map((e) => e.kind),
    ).toEqual(['departure', 'arrival']);
  });

  it('refuse un départ sur une matinée déjà occupée et conserve un départ compatible', () => {
    const other = { ...r, id: 'o', start: '2026-12-24', end: '2026-12-27' };
    expect(selectableDate('2026-12-25', 'departure', r, [other], S)).toBe(false);
    expect(changeArrivalDate('2026-12-19', { ...r, end: '2026-12-23' }, [], S).end).toBe(
      '2026-12-23',
    );
  });
});

describe('situation actuelle optimisée (AUD-24)', () => {
  // Implémentation d'origine, conservée comme référence (comparaison de toutes les paires).
  const reference = (all: Booking[], now: string) => {
    const startOf = (r: Booking) => r.start + 'T' + r.arrival;
    const endOf = (r: Booking) => r.end + 'T' + r.departure;
    const sorted = [...all].sort((a, b) => startOf(a).localeCompare(startOf(b)));
    return sorted
      .flatMap((r) =>
        sorted
          .filter((s) => r.id !== s.id && r.end === s.start && endOf(r) <= startOf(s))
          .map((s) => ({ r, s })),
      )
      .find(({ r, s }) => endOf(r) <= now && now < startOf(s));
  };
  // Générateur pseudo-aléatoire déterministe.
  let seedValue = 42;
  const random = () => (seedValue = (seedValue * 1103515245 + 12345) % 2147483648) / 2147483648;
  const pick = <T>(xs: T[]) => xs[Math.floor(random() * xs.length)];
  const day = (n: number) => new Date(Date.UTC(2026, 11, 1 + n)).toISOString().slice(0, 10);
  const hours = ['09:00', '10:00', '11:00', '12:00', '13:00', '15:00', '16:00', '17:00'];

  it('donne exactement le même résultat que l’implémentation d’origine', () => {
    let compared = 0;
    for (let set = 0; set < 200; set++) {
      const all: Booking[] = Array.from({ length: 2 + Math.floor(random() * 25) }, (_, i) => {
        const start = Math.floor(random() * 20);
        return {
          ...seed[0],
          id: 'b' + i,
          start: day(start),
          end: day(start + 1 + Math.floor(random() * 3)),
          arrival: pick(hours),
          departure: pick(hours),
        };
      });
      for (let k = 0; k < 30; k++) {
        const now = day(Math.floor(random() * 24)) + 'T' + pick([...hours, '00:00', '23:59']);
        expect(staySituation(all, now).turn).toEqual(reference(all, now));
        compared++;
      }
    }
    expect(compared).toBe(6000);
  });

  it('reste rapide avec 5 000 réservations enchaînées', () => {
    const all: Booking[] = Array.from({ length: 5000 }, (_, i) => ({
      ...seed[0],
      id: 'r' + i,
      start: day(2 * i),
      end: day(2 * i + 2),
      arrival: '16:00',
      departure: '11:00',
    }));
    const t = performance.now();
    const x = staySituation(all, day(5000) + 'T13:00');
    expect(performance.now() - t).toBeLessThan(100);
    expect(x.turn?.r.id).toBe('r2499');
    expect(x.remainingMinutes).toBe(180);
  });
});

describe('motifs de refus (saveIssues, V0.3.4.0)', () => {
  const base = { ...blank('2027-03-01', defaults), id: 'n', name: 'Test', platform: 'Airbnb' };
  it('aucun motif pour une réservation valide ; canSave équivalent', () => {
    const r = { ...base, end: '2027-03-04' };
    expect(saveIssues(r, [], defaults)).toEqual([]);
    expect(canSave(r, [], defaults)).toBe(true);
  });
  it('chaque motif est nommé', () => {
    const r = {
      ...base,
      name: ' ',
      platform: 'inconnue',
      end: '2027-03-02',
      adults: 0,
      vehicleCount: 99,
      optionIds: ['absente'],
    };
    expect(saveIssues(r, [], defaults)).toEqual([
      'options',
      'vehicles',
      'dates',
      'guests',
      'name',
      'platform',
    ]);
    expect(canSave(r, [], defaults)).toBe(false);
  });
});
