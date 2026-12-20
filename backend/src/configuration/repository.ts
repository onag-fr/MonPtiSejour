/**
 * Dépôt de la configuration (V0.3.3.0, ADR-018, ADR-020, ADR-056, ADR-061, ADR-068) sur une
 * partition de table (mémoire ou Azure). Toute modification est une transaction de la partition
 * CONFIGURATION incluant la mise à jour conditionnelle (ETag) du marqueur CONFIG_VERSION, dont le
 * compteur est la version exposée au client.
 */
import {
  type PartitionStore,
  StorageConflictError,
  transactInChunks,
  type TransactionOperation,
} from '../storage/partitionStore';
import { type ChecklistTemplate, EMPTY_TEMPLATE } from '@monptisejour/shared/checklist';
import { EMPTY_TASK_SETTINGS, type TaskSettings } from '@monptisejour/shared/tasks';
import {
  CHECKLIST_TEMPLATE_KEY,
  CONFIG_VERSION_KEY,
  markerToEntity,
  markerVersion,
  OPTION_PREFIX,
  optionFromEntity,
  optionToEntity,
  PLATFORM_PREFIX,
  platformFromEntity,
  platformToEntity,
  SETTINGS_KEY,
  settingsFromEntity,
  settingsToEntity,
  SYSTEM_KEY,
  systemFromEntity,
  systemToEntity,
  TASK_SETTINGS_KEY,
  taskSettingsFromEntity,
  taskSettingsToEntity,
  templateFromEntity,
  templateToEntity,
} from './entities';
import {
  type ConfigurationSnapshot,
  initialConfiguration,
  type OptionRecord,
  type PlatformRecord,
  type SettingsRecord,
  type SystemRecord,
} from './model';

/** Stockage non initialisé (entités de base absentes). */
export class NotInitializedError extends Error {
  constructor() {
    super('Configuration non initialisée');
  }
}

/** La version de configuration a changé depuis la lecture (aucune écriture effectuée). */
export class VersionConflictError extends Error {
  constructor() {
    super('Version de configuration périmée');
  }
}

export type ConfigurationChange = {
  /** Instantané sur lequel repose la modification (ETag du marqueur, version). */
  base: Pick<ConfigurationSnapshot, 'markerEtag' | 'version'>;
  settings?: SettingsRecord;
  platforms?: { record: PlatformRecord; create: boolean }[];
  options?: { record: OptionRecord; create: boolean }[];
  /** Checklist par défaut (V0.9.2.0), écrite en entier. */
  preparation?: ChecklistTemplate;
  /** Gestion des tâches (V0.9.3.0), écrite en entier. */
  tasks?: TaskSettings;
  updatedAt: string;
};

const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;

export class ConfigurationRepository {
  constructor(private readonly store: PartitionStore) {}

  /** Initialisation idempotente : relançable sans risque, y compris par deux processus. */
  async initialize(now: string) {
    await this.store.ensureTable();
    const initial = initialConfiguration(now);
    if (!(await this.store.get(SYSTEM_KEY)))
      await this.ignoreExisting([
        { kind: 'create', rowKey: SYSTEM_KEY, properties: systemToEntity(initial.system) },
      ]);
    if (!(await this.store.get(CONFIG_VERSION_KEY)))
      await this.ignoreExisting([
        { kind: 'create', rowKey: SETTINGS_KEY, properties: settingsToEntity(initial.settings) },
        ...initial.platforms.map(
          (p): TransactionOperation => ({
            kind: 'create',
            rowKey: PLATFORM_PREFIX + p.id,
            properties: platformToEntity(p),
          }),
        ),
        { kind: 'create', rowKey: CONFIG_VERSION_KEY, properties: markerToEntity(1, now) },
      ]);
  }

  private async ignoreExisting(operations: TransactionOperation[]) {
    try {
      await this.store.transact(operations);
    } catch (err) {
      if (!(err instanceof StorageConflictError && err.reason === 'exists')) throw err;
    }
  }

  async read(): Promise<ConfigurationSnapshot> {
    const entities = await this.store.list();
    const row = (key: string) => entities.find((e) => e.rowKey === key);
    const marker = row(CONFIG_VERSION_KEY);
    const settings = row(SETTINGS_KEY);
    const system = row(SYSTEM_KEY);
    if (!marker || !settings || !system) throw new NotInitializedError();
    const template = row(CHECKLIST_TEMPLATE_KEY);
    const taskSettings = row(TASK_SETTINGS_KEY);
    return {
      version: markerVersion(marker.properties),
      markerEtag: marker.etag,
      settings: settingsFromEntity(settings.properties),
      platforms: entities
        .filter((e) => e.rowKey.startsWith(PLATFORM_PREFIX))
        .map((e) => platformFromEntity(e.rowKey, e.properties))
        .sort(byPosition),
      options: entities
        .filter((e) => e.rowKey.startsWith(OPTION_PREFIX))
        .map((e) => optionFromEntity(e.rowKey, e.properties))
        .sort(byPosition),
      preparation: template
        ? templateFromEntity(template.properties)
        : structuredClone(EMPTY_TEMPLATE),
      tasks: taskSettings
        ? taskSettingsFromEntity(taskSettings.properties)
        : structuredClone(EMPTY_TASK_SETTINGS),
      system: systemFromEntity(system.properties),
    };
  }

  /** ETag courant du marqueur CONFIG_VERSION (lecture cohérente des sauvegardes, ADR-018). */
  async markerEtag(): Promise<string | null> {
    return (await this.store.get(CONFIG_VERSION_KEY))?.etag ?? null;
  }

  /** Enregistre une modification et renvoie la nouvelle version ; lève VersionConflictError. */
  async commit(change: ConfigurationChange): Promise<number> {
    const version = change.base.version + 1;
    const operations: TransactionOperation[] = [];
    if (change.settings)
      operations.push({
        kind: 'replace',
        rowKey: SETTINGS_KEY,
        properties: settingsToEntity(change.settings),
      });
    for (const { record, create } of change.platforms ?? [])
      operations.push({
        kind: create ? 'create' : 'replace',
        rowKey: PLATFORM_PREFIX + record.id,
        properties: platformToEntity(record),
      });
    for (const { record, create } of change.options ?? [])
      operations.push({
        kind: create ? 'create' : 'replace',
        rowKey: OPTION_PREFIX + record.id,
        properties: optionToEntity(record),
      });
    if (change.preparation)
      operations.push({
        kind: 'replace',
        rowKey: CHECKLIST_TEMPLATE_KEY,
        properties: templateToEntity(change.preparation, change.updatedAt),
      });
    if (change.tasks)
      operations.push({
        kind: 'replace',
        rowKey: TASK_SETTINGS_KEY,
        properties: taskSettingsToEntity(change.tasks, change.updatedAt),
      });
    operations.push({
      kind: 'replace',
      rowKey: CONFIG_VERSION_KEY,
      properties: markerToEntity(version, change.updatedAt),
      etag: change.base.markerEtag,
    });
    try {
      await this.store.transact(operations);
    } catch (err) {
      if (err instanceof StorageConflictError) throw new VersionConflictError();
      throw err;
    }
    return version;
  }

  /**
   * Remplace tout le contenu de la configuration (restauration sous maintenance, ADR-043) :
   * écriture idempotente des paramètres, plateformes et options, suppression des plateformes et
   * options absentes, puis marqueur incrémenté. Jamais l'entité SYSTEM (ADR-068). Renvoie la
   * nouvelle version.
   */
  async replaceAll(
    content: {
      settings: SettingsRecord;
      platforms: PlatformRecord[];
      options: OptionRecord[];
      preparation: ChecklistTemplate;
      tasks: TaskSettings;
    },
    at: string,
  ): Promise<number> {
    const current = await this.store.list();
    const marker = current.find((e) => e.rowKey === CONFIG_VERSION_KEY);
    if (!marker) throw new NotInitializedError();
    const writes: TransactionOperation[] = [
      { kind: 'replace', rowKey: SETTINGS_KEY, properties: settingsToEntity(content.settings) },
      {
        kind: 'replace',
        rowKey: CHECKLIST_TEMPLATE_KEY,
        properties: templateToEntity(content.preparation, at),
      },
      {
        kind: 'replace',
        rowKey: TASK_SETTINGS_KEY,
        properties: taskSettingsToEntity(content.tasks, at),
      },
      ...content.platforms.map(
        (p): TransactionOperation => ({
          kind: 'replace',
          rowKey: PLATFORM_PREFIX + p.id,
          properties: platformToEntity(p),
        }),
      ),
      ...content.options.map(
        (o): TransactionOperation => ({
          kind: 'replace',
          rowKey: OPTION_PREFIX + o.id,
          properties: optionToEntity(o),
        }),
      ),
    ];
    const kept = new Set(writes.map((w) => w.rowKey));
    const deletes = current
      .filter(
        (e) =>
          (e.rowKey.startsWith(PLATFORM_PREFIX) || e.rowKey.startsWith(OPTION_PREFIX)) &&
          !kept.has(e.rowKey),
      )
      .map((e): TransactionOperation => ({ kind: 'delete', rowKey: e.rowKey, etag: e.etag }));
    await transactInChunks(this.store, [...writes, ...deletes]);
    const version = markerVersion(marker.properties) + 1;
    await this.store.transact([
      { kind: 'replace', rowKey: CONFIG_VERSION_KEY, properties: markerToEntity(version, at) },
    ]);
    return version;
  }

  /**
   * Écrit l'entité SYSTEM (maintenance, V0.3.6.0 ; tests). Jamais exposé au frontend (ADR-068).
   * La mise à jour du marqueur fait échouer toute écriture de configuration lancée avant.
   */
  async writeSystem(system: SystemRecord, base: ConfigurationChange['base']) {
    try {
      await this.store.transact([
        { kind: 'replace', rowKey: SYSTEM_KEY, properties: systemToEntity(system) },
        {
          kind: 'replace',
          rowKey: CONFIG_VERSION_KEY,
          properties: markerToEntity(base.version + 1, system.updatedAt),
          etag: base.markerEtag,
        },
      ]);
    } catch (err) {
      if (err instanceof StorageConflictError) throw new VersionConflictError();
      throw err;
    }
  }
}
