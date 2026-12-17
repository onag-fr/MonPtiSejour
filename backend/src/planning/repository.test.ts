import { describe, expect, it } from 'vitest';
import { MemoryPartition } from '../storage/memoryPartition';
import { NotInitializedError } from '../configuration/repository';
import { booking } from '../testing/reservations';
import {
  PLANNING_PARTITION,
  PlanningRepository,
  SCHEDULE_VERSION_KEY,
  ScheduleConflictError,
} from './repository';

const NOW = '2026-12-15T08:00:00.000Z';

describe('dépôt du planning (V0.3.3.0)', () => {
  it('initialisation idempotente du marqueur SCHEDULE_VERSION', async () => {
    const s = new MemoryPartition(PLANNING_PARTITION);
    const repo = new PlanningRepository(s);
    await repo.initialize(NOW);
    const first = await s.get(SCHEDULE_VERSION_KEY);
    await repo.initialize('2026-12-16T00:00:00.000Z');
    expect(await s.get(SCHEDULE_VERSION_KEY)).toEqual(first);
    expect(first?.properties).toEqual({ version: 1, updatedAt: NOW });
  });

  it('deux initialisations simultanées : un seul marqueur', async () => {
    const s = new MemoryPartition(PLANNING_PARTITION);
    await Promise.all([
      new PlanningRepository(s).initialize(NOW),
      new PlanningRepository(s).initialize(NOW),
    ]);
    expect((await s.list()).length).toBe(1);
  });

  it('références des réservations aux plateformes et options (marqueur ignoré)', async () => {
    const s = new MemoryPartition(PLANNING_PARTITION);
    const repo = new PlanningRepository(s);
    await repo.initialize(NOW);
    await s.transact([
      {
        kind: 'create',
        rowKey: 'RESERVATION_a',
        properties: { platform: 'Airbnb', optionIdsJson: '["o1","o2"]' },
      },
      { kind: 'create', rowKey: 'RESERVATION_b', properties: { platform: 'Direct' } },
      { kind: 'create', rowKey: 'AUTRE', properties: { platform: 'Ignorée' } },
    ]);
    const refs = await repo.references();
    expect([...refs.platformIds].sort()).toEqual(['Airbnb', 'Direct']);
    expect([...refs.optionIds].sort()).toEqual(['o1', 'o2']);
  });

  it('liste d’options illisible : erreur (jamais ignorée, une option serait supprimée à tort)', async () => {
    const s = new MemoryPartition(PLANNING_PARTITION);
    const repo = new PlanningRepository(s);
    for (const bad of ['{', '"o1"'])
      await s.transact([
        { kind: 'replace', rowKey: 'RESERVATION_x', properties: { optionIdsJson: bad } },
      ]);
    await expect(repo.references()).rejects.toThrow(/optionIdsJson/);
  });
});

describe('réservations du planning (V0.3.4.0)', () => {
  const rec = (id: string, revision = 1) => ({
    record: { booking: booking(id), revision, createdAt: NOW, updatedAt: NOW },
  });
  async function ready() {
    const store = new MemoryPartition(PLANNING_PARTITION);
    const repo = new PlanningRepository(store);
    await repo.initialize(NOW);
    return { store, repo };
  }

  it('non initialisé : erreur dédiée', async () => {
    await expect(
      new PlanningRepository(new MemoryPartition(PLANNING_PARTITION)).read(),
    ).rejects.toBeInstanceOf(NotInitializedError);
  });

  it('création, remplacement et suppression, chacune avec le marqueur', async () => {
    const { repo } = await ready();
    let s = await repo.read();
    expect([s.version, s.reservations]).toEqual([1, []]);
    await repo.commit({ base: s, put: rec('a'), updatedAt: NOW });
    s = await repo.read();
    expect(s.version).toBe(2);
    expect(s.reservations.map((r) => [r.booking.id, r.revision])).toEqual([['a', 1]]);
    await repo.commit({
      base: s,
      put: { ...rec('a', 2), etag: s.reservations[0].etag },
      updatedAt: NOW,
    });
    s = await repo.read();
    expect([s.version, s.reservations[0].revision]).toEqual([3, 2]);
    await repo.commit({
      base: s,
      remove: { id: 'a', etag: s.reservations[0].etag },
      updatedAt: NOW,
    });
    s = await repo.read();
    expect([s.version, s.reservations]).toEqual([4, []]);
  });

  it('planning modifié depuis la lecture : conflit, aucune écriture', async () => {
    const { repo } = await ready();
    const stale = await repo.read();
    await repo.commit({ base: stale, put: rec('a'), updatedAt: NOW });
    await expect(
      repo.commit({ base: stale, put: rec('b'), updatedAt: NOW }),
    ).rejects.toBeInstanceOf(ScheduleConflictError);
    expect((await repo.read()).reservations.map((r) => r.booking.id)).toEqual(['a']);
  });

  it('erreur du stockage autre qu’un conflit : propagée', async () => {
    const { store, repo } = await ready();
    const s = await repo.read();
    store.transact = async () => {
      throw new Error('panne');
    };
    await expect(repo.commit({ base: s, put: rec('a'), updatedAt: NOW })).rejects.toThrow('panne');
  });

  it('marqueur sans version lisible : non initialisé', async () => {
    const { store, repo } = await ready();
    await store.transact([{ kind: 'replace', rowKey: SCHEDULE_VERSION_KEY, properties: {} }]);
    await expect(repo.read()).rejects.toBeInstanceOf(NotInitializedError);
  });
});
