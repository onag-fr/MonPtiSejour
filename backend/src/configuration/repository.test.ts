import { defaults, validSettings } from '@monptisejour/shared/settings';
import { afterAll, describe, expect, it } from 'vitest';
import { AzurePartition, createTableClient } from '../storage/azurePartition';
import { MemoryPartition } from '../storage/memoryPartition';
import type { PartitionStore } from '../storage/partitionStore';
import { azuriteStorage } from '../testing/azurite';
import {
  CONFIG_VERSION_KEY,
  CONFIGURATION_PARTITION,
  EntityFormatError,
  optionFromEntity,
  platformFromEntity,
  SETTINGS_KEY,
  settingsFromEntity,
  systemFromEntity,
} from './entities';
import { initialConfiguration, type PlatformRecord, toSettings } from './model';
import { ConfigurationRepository, NotInitializedError, VersionConflictError } from './repository';

const NOW = '2026-12-15T08:00:00.000Z';
const LATER = '2026-12-15T09:00:00.000Z';

const platform = (id: string, position: number, extra: Partial<PlatformRecord> = {}) =>
  ({
    id,
    name: `Plateforme ${id}`,
    color: '#123456',
    state: 'active',
    commissionRateBp: null,
    commissionVatBp: null,
    taxCollector: null,
    position,
    createdAt: LATER,
    updatedAt: LATER,
    ...extra,
  }) satisfies PlatformRecord;

function describeRepository(name: string, store: () => Promise<PartitionStore>) {
  describe(`dépôt de configuration : ${name}`, () => {
    it('initialisation : valeurs de shared, version 1, relançable sans effet', async () => {
      const s = await store();
      const repo = new ConfigurationRepository(s);
      await expect(repo.read()).rejects.toBeInstanceOf(NotInitializedError);
      await repo.initialize(NOW);
      const first = await repo.read();
      await repo.initialize(LATER);
      const again = await repo.read();
      expect(again).toEqual(first);
      expect(first.version).toBe(1);
      expect(first.system).toEqual({ schemaVersion: 8, maintenance: null, updatedAt: NOW });
      expect(first.platforms.map((p) => [p.id, p.state, p.position])).toEqual([
        ['Airbnb', 'active', 0],
        ['Booking', 'active', 1],
        ['Direct', 'active', 2],
      ]);
      expect(first.options).toEqual([]);
      // Objet Settings reconstitué identique aux valeurs initiales du frontend (logo excepté).
      const settings = toSettings(first.settings, first.platforms, first.options);
      expect(settings).toEqual({ ...defaults, logo: '' });
      expect(validSettings(settings)).toBe(true);
    });

    it('deux initialisations simultanées (deux processus) : un seul état initial', async () => {
      const s = await store();
      const a = new ConfigurationRepository(s);
      const b = new ConfigurationRepository(s);
      await Promise.all([a.initialize(NOW), b.initialize(NOW)]);
      expect((await a.read()).version).toBe(1);
    });

    it('modification : nouvelle version, paramètres, création et remplacement', async () => {
      const repo = new ConfigurationRepository(await store());
      await repo.initialize(NOW);
      const base = await repo.read();
      const version = await repo.commit({
        base,
        settings: { ...base.settings, propertyName: 'Autre hébergement', updatedAt: LATER },
        platforms: [
          { record: platform('neuve', 3), create: true },
          {
            record: { ...base.platforms[0], state: 'disabled', updatedAt: LATER },
            create: false,
          },
        ],
        options: [
          {
            record: {
              id: 'opt',
              name: 'Option',
              state: 'active',
              position: 0,
              createdAt: LATER,
              updatedAt: LATER,
            },
            create: true,
          },
        ],
        updatedAt: LATER,
      });
      expect(version).toBe(2);
      const next = await repo.read();
      expect(next.version).toBe(2);
      expect(next.markerEtag).not.toBe(base.markerEtag);
      expect(next.settings.propertyName).toBe('Autre hébergement');
      expect(next.platforms.map((p) => [p.id, p.state])).toEqual([
        ['Airbnb', 'disabled'],
        ['Booking', 'active'],
        ['Direct', 'active'],
        ['neuve', 'active'],
      ]);
      expect(next.options.map((o) => o.id)).toEqual(['opt']);
    });

    it('version périmée : refus sans aucune écriture (deux processus)', async () => {
      const s = await store();
      const a = new ConfigurationRepository(s);
      const b = new ConfigurationRepository(s);
      await a.initialize(NOW);
      const base = await a.read();
      const change = (propertyName: string) => ({
        base,
        settings: { ...base.settings, propertyName, updatedAt: LATER },
        platforms: [{ record: platform(propertyName, 3), create: true }],
        updatedAt: LATER,
      });
      const results = await Promise.allSettled([
        a.commit(change('premier')),
        b.commit(change('second')),
      ]);
      const ok = results.filter((r) => r.status === 'fulfilled');
      const refused = results.filter((r) => r.status === 'rejected');
      expect(ok).toHaveLength(1);
      expect(refused).toHaveLength(1);
      expect((refused[0] as PromiseRejectedResult).reason).toBeInstanceOf(VersionConflictError);
      const after = await a.read();
      expect(after.version).toBe(2);
      // La modification refusée n'a laissé aucune trace (ni paramètre, ni plateforme).
      expect(after.platforms).toHaveLength(4);
      expect(after.platforms[3].id).toBe(after.settings.propertyName);
    });

    it('création d’un élément existant : refus de toute la transaction', async () => {
      const repo = new ConfigurationRepository(await store());
      await repo.initialize(NOW);
      const base = await repo.read();
      await expect(
        repo.commit({
          base,
          platforms: [{ record: platform('Airbnb', 9), create: true }],
          updatedAt: LATER,
        }),
      ).rejects.toBeInstanceOf(VersionConflictError);
      expect((await repo.read()).version).toBe(1);
    });

    it('rubrique Tarification : paramètres, 50 plateformes et marqueur en une transaction', async () => {
      const repo = new ConfigurationRepository(await store());
      await repo.initialize(NOW);
      let base = await repo.read();
      await repo.commit({
        base,
        platforms: Array.from({ length: 47 }, (_, i) => ({
          record: platform(`p${i}`, 3 + i),
          create: true,
        })),
        updatedAt: LATER,
      });
      base = await repo.read();
      expect(base.platforms).toHaveLength(50);
      await repo.commit({
        base,
        settings: { ...base.settings, trackPayments: true, updatedAt: LATER },
        platforms: base.platforms.map((p) => ({
          record: { ...p, commissionRateBp: 1000, updatedAt: LATER },
          create: false,
        })),
        updatedAt: LATER,
      });
      const after = await repo.read();
      expect(after.settings.trackPayments).toBe(true);
      expect(after.platforms.every((p) => p.commissionRateBp === 1000)).toBe(true);
    });

    it('maintenance (SYSTEM) : écriture et invalidation de la version lue avant', async () => {
      const repo = new ConfigurationRepository(await store());
      await repo.initialize(NOW);
      const base = await repo.read();
      await repo.writeSystem(
        { ...base.system, maintenance: { reason: 'restauration', since: LATER }, updatedAt: LATER },
        base,
      );
      const after = await repo.read();
      expect(after.system.maintenance).toEqual({ reason: 'restauration', since: LATER });
      expect(after.version).toBe(2);
      await expect(repo.commit({ base, updatedAt: LATER })).rejects.toBeInstanceOf(
        VersionConflictError,
      );
      await expect(repo.writeSystem(after.system, base)).rejects.toBeInstanceOf(
        VersionConflictError,
      );
    });
  });
}

describeRepository('mémoire', async () => new MemoryPartition(CONFIGURATION_PARTITION));

const cleanups: (() => Promise<void>)[] = [];
let n = 0;
describeRepository('Azurite', async () => {
  const table = `Configuration${n++}`;
  const { storage, cleanup } = await azuriteStorage([table]);
  cleanups.push(cleanup);
  return new AzurePartition(createTableClient(storage, table), CONFIGURATION_PARTITION);
});
afterAll(async () => {
  for (const c of cleanups) await c();
});

describe('correspondance des entités (DATA_MODEL.md)', () => {
  it('valeurs nulles non stockées et relues comme nulles ; URL facultative', async () => {
    const s = new MemoryPartition(CONFIGURATION_PARTITION);
    const repo = new ConfigurationRepository(s);
    await repo.initialize(NOW);
    const base = await repo.read();
    await repo.commit({
      base,
      settings: {
        ...base.settings,
        pricing: { weekdayNightCents: null, weekendNightCents: 0, cleaningCents: null },
        logoContentType: 'image/png',
      },
      platforms: [
        {
          record: platform('url', 3, {
            managementUrl: 'https://exemple.fr/',
            taxCollector: 'host',
          }),
          create: true,
        },
      ],
      updatedAt: LATER,
    });
    const raw = (await s.get(SETTINGS_KEY))!.properties;
    expect(raw.pricing_weekdayNightCents).toBeUndefined();
    expect(raw.pricing_weekendNightCents).toBe(0);
    const read = await repo.read();
    expect(read.settings.pricing).toEqual({
      weekdayNightCents: null,
      weekendNightCents: 0,
      cleaningCents: null,
    });
    expect(read.settings.logoContentType).toBe('image/png');
    expect(read.platforms[3].managementUrl).toBe('https://exemple.fr/');
    expect(read.platforms[3].taxCollector).toBe('host');
    expect(read.platforms[0].managementUrl).toBeUndefined();
  });

  it('entités illisibles : erreur explicite, jamais interprétées', () => {
    const initial = initialConfiguration(NOW);
    expect(() => settingsFromEntity({ appName: 1 })).toThrow(EntityFormatError);
    expect(() =>
      settingsFromEntity({
        appName: 'a',
        propertyName: 'b',
        touristTaxRulesJson: '{',
      }),
    ).toThrow(/touristTaxRulesJson/);
    const p = { id: 'x', name: 'x', color: '#000000', position: 0, createdAt: NOW, updatedAt: NOW };
    expect(() => platformFromEntity('PLATFORM_x', { ...p, state: 'autre' })).toThrow(/state/);
    expect(() =>
      platformFromEntity('PLATFORM_x', { ...p, state: 'active', taxCollector: 'autre' }),
    ).toThrow(/taxCollector/);
    expect(() =>
      platformFromEntity('PLATFORM_x', { ...p, state: 'active', commissionRateBp: '15' }),
    ).toThrow(/commissionRateBp/);
    expect(() => optionFromEntity('OPTION_x', { ...p, state: 'deleted', position: 'x' })).toThrow(
      /position/,
    );
    expect(() => systemFromEntity({ schemaVersion: 8, maintenanceEnabled: 'non' })).toThrow(
      /maintenanceEnabled/,
    );
    expect(initial.system.maintenance).toBeNull();
    // État de restauration (V0.3.6.0) : relu tel quel, illisible signalé.
    const sys = { schemaVersion: 8, maintenanceEnabled: false, updatedAt: NOW };
    expect(() => systemFromEntity({ ...sys, restoreJson: '{' })).toThrow(/restoreJson/);
    expect(() => systemFromEntity({ ...sys, restoreJson: 'null' })).toThrow(/restoreJson/);
    expect(systemFromEntity({ ...sys, restoreJson: '{"id":"r"}' }).restore).toEqual({ id: 'r' });
  });

  it('stockage partiel (marqueur absent) : non initialisé', async () => {
    const s = new MemoryPartition(CONFIGURATION_PARTITION);
    const repo = new ConfigurationRepository(s);
    await repo.initialize(NOW);
    const marker = (await s.get(CONFIG_VERSION_KEY))!;
    expect(marker.properties.version).toBe(1);
    const empty = new ConfigurationRepository(new MemoryPartition(CONFIGURATION_PARTITION));
    await expect(empty.read()).rejects.toBeInstanceOf(NotInitializedError);
  });
});
