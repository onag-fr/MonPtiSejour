/**
 * Service des réservations (V0.3.4.0) : règles de `shared` appliquées par le serveur, révisions,
 * cas de concurrence et de suppression logique difficiles à provoquer par l'API.
 */
import { describe, expect, it } from 'vitest';
import { CONFIGURATION_PARTITION } from '../configuration/entities';
import { ConfigurationRepository } from '../configuration/repository';
import type { HttpProblem } from '../problem';
import { MemoryPartition } from '../storage/memoryPartition';
import { booking, fields, pricing } from '../testing/reservations';
import { PLANNING_PARTITION, PlanningRepository } from './repository';
import {
  MAX_PAYMENTS,
  MAX_WRITE_ATTEMPTS,
  preparationWarnings,
  ReservationService,
} from './service';

// Mardi 2 mars 2027, 11 h à Paris.
const NOW = new Date('2027-03-02T10:00:00.000Z');
const problem = (status: number, code: string, extra: object = {}) =>
  expect.objectContaining({ status, code, ...extra }) as unknown as HttpProblem;

async function setup() {
  const configuration = new ConfigurationRepository(new MemoryPartition(CONFIGURATION_PARTITION));
  const planning = new PlanningRepository(new MemoryPartition(PLANNING_PARTITION));
  await configuration.initialize(NOW.toISOString());
  await planning.initialize(NOW.toISOString());
  const service = new ReservationService({ configuration, planning, now: () => NOW });
  /** Réservation écrite directement (historique créé avec d'autres paramètres). */
  const store = async (b = booking('h')) => {
    const s = await planning.read();
    await planning.commit({
      base: s,
      put: { record: { booking: b, revision: 1, createdAt: 'x', updatedAt: 'x' } },
      updatedAt: 'x',
    });
  };
  const setState = async (
    kind: 'platforms' | 'options',
    id: string,
    state: 'disabled' | 'deleted',
  ) => {
    const s = await configuration.read();
    const item = s[kind].find((i) => i.id === id)!;
    await configuration.commit({
      base: s,
      [kind]: [{ record: { ...item, state }, create: false }],
      updatedAt: 'x',
    });
  };
  const addOption = async (id: string) => {
    const s = await configuration.read();
    await configuration.commit({
      base: s,
      options: [
        {
          record: { id, name: id, state: 'active', position: 0, createdAt: 'x', updatedAt: 'x' },
          create: true,
        },
      ],
      updatedAt: 'x',
    });
  };
  return { configuration, planning, service, store, setState, addOption };
}

describe('lecture et filtres', () => {
  it('statuts à l’heure de l’hébergement, période jour de départ compris, plateforme', async () => {
    const { service, store } = await setup();
    await store(booking('passe', { start: '2027-02-20', end: '2027-02-22' }));
    await store(booking('encours', { start: '2027-03-01', end: '2027-03-02', departure: '12:00' }));
    await store(booking('futur', { platform: 'Booking', start: '2027-03-10', end: '2027-03-12' }));
    const ids = async (q: object) => (await service.list(q)).map((r) => r.reservation.id);
    expect(await ids({})).toEqual(['passe', 'encours', 'futur']);
    expect(await ids({ status: 'past' })).toEqual(['passe']);
    expect(await ids({ status: 'current' })).toEqual(['encours']);
    expect(await ids({ status: 'upcoming' })).toEqual(['futur']);
    // Jour de départ compris (décision 3) ; jour d'arrivée compris.
    expect(await ids({ from: '2027-02-22', to: '2027-02-22' })).toEqual(['passe']);
    expect(await ids({ from: '2027-03-12' })).toEqual(['futur']);
    expect(await ids({ to: '2027-03-01' })).toEqual(['passe', 'encours']);
    expect(await ids({ platformId: 'Booking' })).toEqual(['futur']);
    expect((await service.get('futur')).version).toBe(1);
    await expect(service.get('absente')).rejects.toEqual(problem(404, 'NOT_FOUND'));
  });

  it('stockage non initialisé : 503', async () => {
    const configuration = new ConfigurationRepository(new MemoryPartition(CONFIGURATION_PARTITION));
    const planning = new PlanningRepository(new MemoryPartition(PLANNING_PARTITION));
    const service = new ReservationService({ configuration, planning });
    await expect(service.list({})).rejects.toEqual(problem(503, 'SERVICE_UNAVAILABLE'));
  });
});

describe('création, modification, suppression', () => {
  it('révisions, création rejouée, 412 et 404', async () => {
    const { service } = await setup();
    const created = await service.create({ id: 'r1', ...fields() });
    expect([created.version, created.warnings]).toEqual([1, []]);
    await expect(service.create({ id: 'r1', ...fields() })).rejects.toEqual(
      problem(409, 'ALREADY_EXISTS'),
    );
    await expect(service.update('r1', 2, fields({ notes: 'x' }))).rejects.toEqual(
      problem(412, 'PRECONDITION_FAILED'),
    );
    const updated = await service.update('r1', 1, fields({ notes: 'Note' }));
    expect([updated.version, updated.reservation.notes]).toEqual([2, 'Note']);
    await expect(service.update('absente', 1, fields())).rejects.toEqual(problem(404, 'NOT_FOUND'));
    await expect(service.remove('r1', 1)).rejects.toEqual(problem(412, 'PRECONDITION_FAILED'));
    await service.remove('r1', 2);
    expect(await service.list({})).toEqual([]);
    await expect(service.remove('r1', 2)).rejects.toEqual(problem(404, 'NOT_FOUND'));
  });

  it('champs inconnus supprimés (tarification comprise), comme à l’import', async () => {
    const { service } = await setup();
    const input = { id: 'r1', ...fields(), pricing: { ...pricing(), inconnu: 'x' } } as never;
    const { reservation } = await service.create(input);
    expect('inconnu' in (reservation.pricing as object)).toBe(false);
    expect((await service.get('r1')).reservation).toEqual(reservation);
  });

  it('suppression définitive, versements compris (AB02)', async () => {
    const { service } = await setup();
    await service.create({
      id: 'r1',
      ...fields({
        pricing: pricing(),
        payments: [{ id: 'p', date: '2027-02-01', amountCents: 100, taxCents: 0, label: '' }],
      }),
    });
    await service.remove('r1', 1);
    await expect(service.get('r1')).rejects.toEqual(problem(404, 'NOT_FOUND'));
  });
});

describe('règles de `shared`', () => {
  it('chevauchement : 409 avec dates, heures et identifiants, jamais le nom', async () => {
    const { service, store } = await setup();
    await store(booking('a', { name: 'Dupont', start: '2027-03-03', end: '2027-03-06' }));
    const err = await service.create({ id: 'b', ...fields() }).catch((e) => e);
    expect(err).toEqual(
      problem(409, 'OVERLAP', {
        extensions: {
          conflicts: [
            {
              id: 'a',
              start: '2027-03-03',
              end: '2027-03-06',
              arrival: '16:00',
              departure: '11:00',
            },
          ],
        },
      }),
    );
    expect(JSON.stringify(err)).not.toContain('Dupont');
  });

  it('rotation le même jour possible ; temps de préparation insuffisant : avertissement', async () => {
    const { service, store } = await setup();
    await store(booking('a', { start: '2027-02-27', end: '2027-03-01' }));
    await store(booking('c', { start: '2027-03-04', end: '2027-03-06', arrival: '13:00' }));
    // Arrivée à 12 h (départ précédent à 11 h, préparation de 180 min) ; départ à 11 h, suivant à 13 h.
    const { warnings } = await service.create({
      id: 'b',
      ...fields({ start: '2027-03-01', end: '2027-03-04', arrival: '12:00' }),
    });
    expect(warnings).toEqual([
      { code: 'PREPARATION_TIME', reservationId: 'a', minutes: 60 },
      { code: 'PREPARATION_TIME', reservationId: 'c', minutes: 120 },
    ]);
    expect(preparationWarnings(booking('x'), [booking('x')], 180)).toEqual([]);
  });

  it.each([
    ['durée minimale', fields({ end: '2027-03-02' }), ['dates']],
    ['capacité', fields({ adults: 0 }), ['guests']],
    ['nom', fields({ name: '  ' }), ['name']],
    ['véhicules', fields({ vehicleCount: 99 }), ['vehicles']],
  ])('refus motivé : %s', async (_, input, issues) => {
    const { service } = await setup();
    await expect(service.create({ id: 'r', ...input })).rejects.toEqual(
      problem(400, 'INVALID_RESERVATION', { extensions: { issues } }),
    );
  });

  it.each([
    ['plateforme inconnue', fields({ platform: 'inconnue' })],
    ['option inconnue', fields({ optionIds: ['absente'] })],
    ['dates invalides', fields({ start: '2027-02-30' })],
    ['tarification invalide', fields({ pricing: pricing({ cleaningCents: -1 }) })],
    [
      `plus de ${MAX_PAYMENTS} versements (AB21)`,
      fields({
        pricing: pricing(),
        payments: Array.from({ length: MAX_PAYMENTS + 1 }, (_, i) => ({
          id: `p${i}`,
          date: '2027-02-01',
          amountCents: 1,
          taxCents: 0,
          label: '',
        })),
      }),
    ],
  ])('invariant technique : %s', async (_, input) => {
    const { service } = await setup();
    await expect(service.create({ id: 'r', ...input })).rejects.toEqual(
      problem(400, 'INVALID_RESERVATION', { extensions: { issues: ['structure'] } }),
    );
  });

  it(`${MAX_PAYMENTS} versements de libellé maximal acceptés`, async () => {
    const { service } = await setup();
    const payments = Array.from({ length: MAX_PAYMENTS }, (_, i) => ({
      id: String(i).padStart(36, 'p'),
      date: '2027-02-01',
      amountCents: 100_000_000,
      taxCents: 0,
      label: 'é'.repeat(200),
    }));
    const { reservation } = await service.create({
      id: 'r',
      ...fields({ pricing: pricing(), payments }),
    });
    expect(reservation.payments).toHaveLength(MAX_PAYMENTS);
  });

  it('réservation historique (AUD-14) : modifiable si dates et voyageurs sont inchangés', async () => {
    const { service, store } = await setup();
    // Une nuit et 9 adultes : contraire aux paramètres actuels (2 nuits, 7 adultes).
    const kept = { start: '2027-04-01', end: '2027-04-02', adults: 9 };
    await store(booking('h', kept));
    const ok = await service.update('h', 1, fields({ ...kept, notes: 'Note' }));
    expect(ok.version).toBe(2);
    // Dates modifiées : la durée minimale s'applique ; voyageurs modifiés : la capacité aussi.
    await expect(
      service.update('h', 2, fields({ ...kept, start: '2027-04-05', end: '2027-04-06' })),
    ).rejects.toEqual(problem(400, 'INVALID_RESERVATION', { extensions: { issues: ['dates'] } }));
    await expect(service.update('h', 2, fields({ ...kept, adults: 8 }))).rejects.toEqual(
      problem(400, 'INVALID_RESERVATION', { extensions: { issues: ['guests'] } }),
    );
  });
});

describe('plateformes et options supprimées ou désactivées (ADR-067)', () => {
  it('aucune nouvelle référence ; réservation existante toujours modifiable', async () => {
    const { service, store, setState, addOption } = await setup();
    await addOption('o1');
    await store(booking('h', { platform: 'Booking', optionIds: ['o1'] }));
    await setState('platforms', 'Booking', 'deleted');
    await setState('options', 'o1', 'deleted');
    await setState('platforms', 'Direct', 'disabled');
    await expect(
      service.create({
        id: 'n',
        ...fields({ platform: 'Booking', start: '2027-05-01', end: '2027-05-04' }),
      }),
    ).rejects.toEqual(
      problem(400, 'INVALID_RESERVATION', { extensions: { issues: ['platform'] } }),
    );
    await expect(
      service.create({
        id: 'n',
        ...fields({ platform: 'Direct', start: '2027-05-01', end: '2027-05-04' }),
      }),
    ).rejects.toEqual(
      problem(400, 'INVALID_RESERVATION', { extensions: { issues: ['platform'] } }),
    );
    await expect(
      service.create({
        id: 'n',
        ...fields({ optionIds: ['o1'], start: '2027-05-01', end: '2027-05-04' }),
      }),
    ).rejects.toEqual(problem(400, 'INVALID_RESERVATION', { extensions: { issues: ['options'] } }));
    const kept = await service.update(
      'h',
      1,
      fields({ platform: 'Booking', optionIds: ['o1'], notes: 'x' }),
    );
    expect(kept.version).toBe(2);
  });

  it('élément supprimé pendant l’écriture (autre processus) : repassé à Désactivée', async () => {
    const { service, planning, setState, addOption, configuration } = await setup();
    await addOption('o1');
    const commit = planning.commit.bind(planning);
    planning.commit = async (change) => {
      await setState('platforms', 'Booking', 'deleted');
      await setState('options', 'o1', 'deleted');
      return commit(change);
    };
    await service.create({ id: 'r', ...fields({ platform: 'Booking', optionIds: ['o1'] }) });
    const s = await configuration.read();
    expect(s.platforms.find((p) => p.id === 'Booking')?.state).toBe('disabled');
    expect(s.options.find((o) => o.id === 'o1')?.state).toBe('disabled');
  });

  it('remise à Désactivée : nouvelle tentative si la configuration change entre-temps', async () => {
    const { service, planning, setState, configuration } = await setup();
    const commit = planning.commit.bind(planning);
    let armed = false;
    planning.commit = async (change) => {
      await setState('platforms', 'Booking', 'deleted');
      await commit(change);
      armed = true;
    };
    const configCommit = configuration.commit.bind(configuration);
    configuration.commit = async (change) => {
      if (armed) {
        armed = false;
        // Autre écriture de configuration entre la relecture et la remise à Désactivée.
        const s = await configuration.read();
        const direct = s.platforms.find((p) => p.id === 'Direct')!;
        await configCommit({
          base: s,
          platforms: [{ record: { ...direct, state: 'disabled' }, create: false }],
          updatedAt: 'x',
        });
      }
      return configCommit(change);
    };
    await service.create({ id: 'r', ...fields({ platform: 'Booking' }) });
    const s = await configuration.read();
    expect(s.platforms.find((p) => p.id === 'Booking')?.state).toBe('disabled');
  });

  it('erreur du stockage pendant la remise à Désactivée : propagée', async () => {
    const { service, planning, setState, configuration } = await setup();
    const commit = planning.commit.bind(planning);
    planning.commit = async (change) => {
      await setState('platforms', 'Booking', 'deleted');
      return commit(change);
    };
    configuration.commit = async () => {
      throw new Error('panne');
    };
    await expect(service.create({ id: 'r', ...fields({ platform: 'Booking' }) })).rejects.toThrow(
      'panne',
    );
  });
});

describe('concurrence et maintenance', () => {
  it('planning modifié entre la lecture et l’écriture : relu et revalidé', async () => {
    const { service, planning } = await setup();
    const commit = planning.commit.bind(planning);
    let first = true;
    planning.commit = async (change) => {
      if (first) {
        first = false;
        // Autre processus : réservation qui chevauche, écrite juste avant.
        const s = await planning.read();
        await commit({
          base: s,
          put: {
            record: {
              booking: booking('autre', { start: '2027-03-03', end: '2027-03-05' }),
              revision: 1,
              createdAt: 'x',
              updatedAt: 'x',
            },
          },
          updatedAt: 'x',
        });
      }
      return commit(change);
    };
    await expect(service.create({ id: 'r', ...fields() })).rejects.toEqual(problem(409, 'OVERLAP'));
    expect((await service.list({})).map((r) => r.reservation.id)).toEqual(['autre']);
  });

  it(`${MAX_WRITE_ATTEMPTS} conflits successifs : 409 CONCURRENT_MODIFICATION, rien n’est écrit`, async () => {
    const { service, planning } = await setup();
    const commit = planning.commit.bind(planning);
    planning.commit = async (change) => {
      const s = await planning.read();
      await commit({ base: s, updatedAt: 'x' }); // marqueur seul modifié par un autre processus
      return commit(change);
    };
    await expect(service.create({ id: 'r', ...fields() })).rejects.toEqual(
      problem(409, 'CONCURRENT_MODIFICATION'),
    );
    expect(await service.list({})).toEqual([]);
  });

  it('réservation trop volumineuse pour une entité : 400', async () => {
    const { service, planning } = await setup();
    const commit = planning.commit.bind(planning);
    planning.commit = async (change) => {
      if (change.put) change.put.record.booking.notes = 'x'.repeat(40_000);
      return commit(change);
    };
    await expect(service.create({ id: 'r', ...fields() })).rejects.toEqual(
      problem(400, 'RESERVATION_TOO_LARGE'),
    );
  });

  it('autre erreur du stockage : propagée', async () => {
    const { service, planning } = await setup();
    planning.commit = async () => {
      throw new Error('panne');
    };
    await expect(service.create({ id: 'r', ...fields() })).rejects.toThrow('panne');
  });

  it('maintenance : écritures refusées (503), lecture possible', async () => {
    const { service, configuration } = await setup();
    const s = await configuration.read();
    await configuration.writeSystem(
      { ...s.system, maintenance: { reason: 'test', since: 'x' } },
      s,
    );
    await expect(service.create({ id: 'r', ...fields() })).rejects.toEqual(
      problem(503, 'MAINTENANCE'),
    );
    expect(await service.list({})).toEqual([]);
  });
});
