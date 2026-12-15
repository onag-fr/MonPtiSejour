import { describe, expect, it } from 'vitest';
import { MemoryPartition } from '../storage/memoryPartition';
import { PLANNING_PARTITION, PlanningRepository, SCHEDULE_VERSION_KEY } from './repository';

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
