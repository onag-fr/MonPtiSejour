/**
 * Service de la configuration (V0.3.3.0) : cas de concurrence et de défaillance difficiles à
 * provoquer par l'API (autre processus entre la lecture et la transaction, panne du stockage).
 */
import { describe, expect, it } from 'vitest';
import type { PlanningRepository } from '../planning/repository';
import { HttpProblem } from '../problem';
import { MemoryPartition } from '../storage/memoryPartition';
import { CONFIGURATION_PARTITION } from './entities';
import {
  type ConfigurationChange,
  ConfigurationRepository,
  NotInitializedError,
  VersionConflictError,
} from './repository';
import { ConfigurationService } from './service';

const NOW = '2026-12-15T08:00:00.000Z';
const panne = new Error('panne');
const general = {
  appName: 'MonPtiSéjour',
  propertyName: 'Test',
  capacity: 8,
  adults: 7,
  children: 8,
  babies: 7,
  vehicles: 5,
  minNights: 2,
  arrival: '16:00',
  departure: '11:00',
  prep: 180,
  primary: '#52715f',
  nav: '#24332c',
};

async function setup(planning?: Partial<PlanningRepository>) {
  const configuration = new ConfigurationRepository(new MemoryPartition(CONFIGURATION_PARTITION));
  await configuration.initialize(NOW);
  const refs = { platformIds: new Set<string>(), optionIds: new Set<string>() };
  const service = new ConfigurationService({
    configuration,
    planning: { references: async () => refs, ...planning } as PlanningRepository,
    productVersion: '0.0.0.0',
    now: () => new Date(NOW),
  });
  return { configuration, service, refs };
}

const problem = (status: number, code: string) =>
  expect.objectContaining({ status, code }) as unknown as HttpProblem;

describe('service de la configuration : concurrence et défaillances', () => {
  it('bootstrap : compteur du planning (V0.4.3.0) ; planning non initialisé : 503', async () => {
    const user = { objectId: 'o', name: 'n' };
    const { service } = await setup({ version: async () => 7 });
    expect((await service.bootstrap(user)).planningVersion).toBe(7);
    // Option absente : aucune déconnexion proposée (V0.9.1.0, décision E4).
    expect((await service.bootstrap(user)).user).toEqual({ ...user, signOut: false });
    const missing = await setup({
      version: async () => {
        throw new NotInitializedError();
      },
    });
    await expect(missing.service.bootstrap(user)).rejects.toEqual(
      problem(503, 'SERVICE_UNAVAILABLE'),
    );
    const broken = await setup({
      version: async () => {
        throw panne;
      },
    });
    await expect(broken.service.bootstrap(user)).rejects.toBe(panne);
  });

  it('lecture : panne propagée telle quelle (jamais déguisée en 503)', async () => {
    const { configuration, service } = await setup();
    configuration.read = async () => {
      throw panne;
    };
    await expect(service.settings()).rejects.toBe(panne);
  });

  it('autre processus entre la lecture et la transaction : 412 ; panne : propagée', async () => {
    const { configuration, service } = await setup();
    const commit = configuration.commit.bind(configuration);
    configuration.commit = async () => {
      throw new VersionConflictError();
    };
    await expect(service.updateSettings(1, general)).rejects.toEqual(
      problem(412, 'PRECONDITION_FAILED'),
    );
    configuration.commit = async () => {
      throw panne;
    };
    await expect(service.updateSettings(1, general)).rejects.toBe(panne);
    configuration.commit = commit;
    expect((await service.updateSettings(1, general)).version).toBe(2);
  });

  it('remise à l’état Désactivée : nouvelle tentative après un conflit, panne propagée', async () => {
    let calls = 0;
    let target = 'Direct';
    const { configuration, service, refs } = await setup({
      references: async () => {
        // Libre à la vérification, utilisée dès la relecture après suppression.
        if (++calls >= 2) refs.platformIds.add(target);
        return refs;
      },
    });
    const commit = configuration.commit.bind(configuration);
    let commits = 0;
    configuration.commit = async (change: ConfigurationChange) => {
      // Première écriture (suppression) acceptée, première remise refusée par un conflit.
      if (++commits === 2) throw new VersionConflictError();
      return commit(change);
    };
    await expect(service.deletePlatform(1, 'Direct')).rejects.toEqual(problem(409, 'IN_USE'));
    const s = await configuration.read();
    expect(s.platforms.find((p) => p.id === 'Direct')?.state).toBe('disabled');
    expect(commits).toBe(3);

    refs.platformIds.clear();
    calls = 0;
    target = 'Booking';
    configuration.commit = async (change: ConfigurationChange) => {
      if (change.platforms?.[0].record.state === 'disabled') throw panne;
      return commit(change);
    };
    await expect(service.deletePlatform(s.version, 'Booking')).rejects.toBe(panne);
  });

  it('élément déjà réactivé par un autre processus : aucune remise, 409 IN_USE', async () => {
    let calls = 0;
    const { configuration, service, refs } = await setup({
      references: async () => {
        if (++calls >= 2) refs.optionIds.add('o');
        return refs;
      },
    });
    const created = await service.createOption(1, { id: 'o', name: 'Option', active: true });
    const commit = configuration.commit.bind(configuration);
    let commits = 0;
    configuration.commit = async (change: ConfigurationChange) => {
      commits++;
      const version = await commit(change);
      // Après la suppression, un autre processus recrée l'état actif (simulation).
      if (change.options?.[0].record.state === 'deleted') {
        const s = await configuration.read();
        await commit({
          base: s,
          options: [{ record: { ...s.options[0], state: 'active' }, create: false }],
          updatedAt: NOW,
        });
      }
      return version;
    };
    await expect(service.deleteOption(created.version, 'o')).rejects.toEqual(
      problem(409, 'IN_USE'),
    );
    expect(commits).toBe(1);
    expect((await configuration.read()).options[0].state).toBe('active');
  });
});
