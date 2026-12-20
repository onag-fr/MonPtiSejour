/**
 * Service de la configuration (V0.3.3.0) : paramètres, rubrique Tarification, plateformes et
 * options. Toute écriture : mutex du processus, refus en maintenance (503, ADR-068), comparaison
 * de la version fournie par le client (412), validation par les fonctions de `shared` (AB06), puis
 * transaction avec le marqueur CONFIG_VERSION (ADR-018). La suppression d'une plateforme ou d'une
 * option est logique et refusée si l'élément est utilisé (AB19, ADR-067) ; après suppression, le
 * planning est relu et l'élément repasse à l'état Désactivée si une réservation l'a référencé
 * entre-temps (première moitié du mécanisme complémentaire, la seconde en V0.3.4.0).
 */
import { randomUUID } from 'node:crypto';
import { PROPERTY_TIME_ZONE, wallClock } from '@monptisejour/shared/clock';
import { LIMITS } from '@monptisejour/shared/limits';
import { safeManagementUrl, validSettings } from '@monptisejour/shared/settings';
import {
  type ChecklistTemplate,
  pickTemplate,
  templateErrors,
} from '@monptisejour/shared/checklist';
import {
  pickTaskSettings,
  type TaskSettings,
  taskSettingsErrors,
} from '@monptisejour/shared/tasks';
import type {
  Bootstrap,
  GeneralSettings,
  OptionCreate,
  OptionUpdate,
  PlatformCreate,
  PlatformUpdate,
  PricingUpdate,
} from '../contracts';
import { detectImageType } from '../assets/image';
import { LOGO_MAX_BYTES } from '../contracts';
import type { User } from '../identity';
import type { PlanningRepository } from '../planning/repository';
import type { TaskRepository } from '../tasks/repository';
import { HttpProblem } from '../problem';
import type { BlobStore } from '../storage/blobStore';
import { Mutex } from '../storage/mutex';
import {
  type ConfigurationSnapshot,
  MAX_STORED_ITEMS,
  type OptionRecord,
  type PlatformRecord,
  publicSettings,
  type SettingsRecord,
  stateOf,
  toOption,
  toPlatformConfig,
  toSettings,
} from './model';
import {
  type ConfigurationChange,
  type ConfigurationRepository,
  NotInitializedError,
  VersionConflictError,
} from './repository';

type Change = Omit<ConfigurationChange, 'base' | 'updatedAt'>;
type Draft = {
  settings: SettingsRecord;
  platforms: PlatformRecord[];
  options: OptionRecord[];
  preparation: ChecklistTemplate;
  tasks: TaskSettings;
};

/**
 * Paramètres publics avec la checklist par défaut (V0.9.2.0) et la gestion des tâches (V0.9.3.0),
 * rangées dans des entités distinctes.
 */
const withPreparation = (
  s: SettingsRecord,
  preparation: ChecklistTemplate,
  tasks: TaskSettings,
) => ({
  ...publicSettings(s),
  preparation,
  tasks,
});

export type ConfigurationServiceOptions = {
  configuration: ConfigurationRepository;
  planning: PlanningRepository;
  /** Tâches (V0.9.3.0) : empreinte servie par /bootstrap (T17-c) ; absent : null. */
  tasks?: TaskRepository;
  productVersion: string;
  /** Déconnexion possible (session Easy Auth, V0.9.1.0) ; faux par défaut. */
  signOut?: boolean;
  /** Conteneur du logo (V0.3.5.0) ; absent : opérations sur le logo indisponibles. */
  assets?: BlobStore;
  now?: () => Date;
};

const notDeleted = <T extends { state: string }>(items: T[]) =>
  items.filter((i) => i.state !== 'deleted');
const nextPosition = (items: { position: number }[]) =>
  items.reduce((max, i) => Math.max(max, i.position + 1), 0);

export class ConfigurationService {
  private readonly mutex = new Mutex();
  private readonly now: () => Date;

  constructor(private readonly o: ConfigurationServiceOptions) {
    this.now = o.now ?? (() => new Date());
  }

  private async read(): Promise<ConfigurationSnapshot> {
    try {
      return await this.o.configuration.read();
    } catch (err) {
      if (err instanceof NotInitializedError) throw new HttpProblem(503, 'SERVICE_UNAVAILABLE');
      throw err;
    }
  }

  private async planningVersion(): Promise<number> {
    try {
      return await this.o.planning.version();
    } catch (err) {
      if (err instanceof NotInitializedError) throw new HttpProblem(503, 'SERVICE_UNAVAILABLE');
      throw err;
    }
  }

  async bootstrap(user: User): Promise<Bootstrap> {
    const s = await this.read();
    return {
      version: s.version,
      settings: withPreparation(s.settings, s.preparation, s.tasks),
      platforms: notDeleted(s.platforms).map(toPlatformConfig),
      options: notDeleted(s.options).map(toOption),
      user: { objectId: user.objectId, name: user.name, signOut: !!this.o.signOut },
      product: { version: this.o.productVersion },
      propertyClock: { ...wallClock(this.now()), timeZone: PROPERTY_TIME_ZONE },
      maintenance: !!s.system.maintenance,
      maintenanceReason: s.system.maintenance?.reason ?? null,
      planningVersion: await this.planningVersion(),
      // Lue seulement si la gestion est activée : une requête projetée par contrôle (T17-c).
      tasksSignature: s.tasks.enabled && this.o.tasks ? await this.o.tasks.signature() : null,
    };
  }

  async settings() {
    const s = await this.read();
    return {
      version: s.version,
      settings: withPreparation(s.settings, s.preparation, s.tasks),
    };
  }

  /**
   * Écriture commune : `build` produit la modification à partir de l'instantané lu sous mutex ;
   * l'état résultant est validé dans son ensemble avant la transaction.
   */
  private write<T>(
    expectedVersion: number,
    build: (s: ConfigurationSnapshot, at: string) => Promise<{ change: Change; result: T }>,
  ): Promise<{ version: number; result: T }> {
    return this.mutex.run(async () => {
      const s = await this.read();
      if (s.system.maintenance) throw new HttpProblem(503, 'MAINTENANCE');
      if (s.version !== expectedVersion) throw new HttpProblem(412, 'PRECONDITION_FAILED');
      const at = this.now().toISOString();
      const { change, result } = await build(s, at);
      this.validate(s, change);
      try {
        const version = await this.o.configuration.commit({ ...change, base: s, updatedAt: at });
        return { version, result };
      } catch (err) {
        if (err instanceof VersionConflictError) throw new HttpProblem(412, 'PRECONDITION_FAILED');
        throw err;
      }
    });
  }

  /** État résultant validé par `shared` ; limites des éléments (décision D2). */
  private validate(s: ConfigurationSnapshot, change: Change) {
    const merge = <T extends { id: string }>(items: T[], changed?: { record: T }[]) => {
      const out = new Map(items.map((i) => [i.id, i]));
      for (const { record } of changed ?? []) out.set(record.id, record);
      return [...out.values()];
    };
    const next: Draft = {
      settings: change.settings ?? s.settings,
      platforms: merge(s.platforms, change.platforms),
      options: merge(s.options, change.options),
      preparation: change.preparation ?? s.preparation,
      tasks: change.tasks ?? s.tasks,
    };
    if (
      notDeleted(next.platforms).length > LIMITS.platforms ||
      notDeleted(next.options).length > LIMITS.options ||
      next.platforms.length > MAX_STORED_ITEMS ||
      next.options.length > MAX_STORED_ITEMS
    )
      throw new HttpProblem(409, 'LIMIT_REACHED');
    if (templateErrors(next.preparation).length) throw new HttpProblem(400, 'INVALID_SETTINGS');
    if (taskSettingsErrors(next.tasks).length) throw new HttpProblem(400, 'INVALID_SETTINGS');
    if (
      !validSettings(
        toSettings(next.settings, next.platforms, next.options, next.preparation, next.tasks),
      )
    )
      throw new HttpProblem(400, 'INVALID_SETTINGS');
  }

  async updateSettings(expectedVersion: number, input: GeneralSettings) {
    const { version, result } = await this.write(expectedVersion, async (s, at) => {
      const settings: SettingsRecord = { ...s.settings, ...input, updatedAt: at };
      return {
        change: { settings },
        result: { settings, preparation: s.preparation, tasks: s.tasks },
      };
    });
    return {
      version,
      settings: withPreparation(result.settings, result.preparation, result.tasks),
    };
  }

  /**
   * Checklist par défaut et activation (V0.9.2.0, rubrique « Préparation de l'hébergement ») en
   * une transaction ; sans effet sur les checklists déjà créées (indépendance, P1).
   */
  async updatePreparation(expectedVersion: number, input: ChecklistTemplate) {
    const { version, result } = await this.write(expectedVersion, async () => {
      const preparation = pickTemplate(input);
      return { change: { preparation }, result: preparation };
    });
    return { version, preparation: result };
  }

  /**
   * Gestion des tâches (V0.9.3.0, rubrique « Gestion des tâches », T2) : activation et catégories
   * en une transaction. Une catégorie supprimée n'est retirée d'aucune tâche : ses tâches valent
   * « Sans catégorie » (réaffectation logique, T3).
   */
  async updateTasks(expectedVersion: number, input: TaskSettings) {
    const { version, result } = await this.write(expectedVersion, async () => {
      const tasks = pickTaskSettings(input);
      return { change: { tasks }, result: tasks };
    });
    return { version, tasks: result };
  }

  async updatePricing(expectedVersion: number, input: PricingUpdate) {
    const { version, result } = await this.write(expectedVersion, async (s, at) => {
      const ids = input.platforms.map((p) => p.id);
      if (new Set(ids).size !== ids.length) throw new HttpProblem(400, 'INVALID_SETTINGS');
      const platforms = input.platforms.map(({ id, ...rates }) => {
        const current = s.platforms.find((p) => p.id === id && p.state !== 'deleted');
        if (!current) throw new HttpProblem(404, 'NOT_FOUND', `Plateforme inconnue : ${id}`);
        return { record: { ...current, ...rates, updatedAt: at }, create: false };
      });
      const settings: SettingsRecord = {
        ...s.settings,
        pricing: input.pricing,
        touristTaxRules: input.touristTaxRules,
        trackPayments: input.trackPayments,
        updatedAt: at,
      };
      const all = s.platforms.map((p) => platforms.find((c) => c.record.id === p.id)?.record ?? p);
      return {
        change: { settings, platforms },
        result: { settings, platforms: all, preparation: s.preparation, tasks: s.tasks },
      };
    });
    return {
      version,
      settings: withPreparation(result.settings, result.preparation, result.tasks),
      platforms: notDeleted(result.platforms).map(toPlatformConfig),
    };
  }

  private static url(value: string | undefined) {
    if (value === undefined || !value.trim()) return undefined;
    const safe = safeManagementUrl(value);
    if (!safe) throw new HttpProblem(400, 'INVALID_SETTINGS', 'Adresse de gestion invalide');
    return value;
  }

  async createPlatform(expectedVersion: number, input: PlatformCreate) {
    const { version, result } = await this.write(expectedVersion, async (s, at) => {
      if (s.platforms.some((p) => p.id === input.id)) throw new HttpProblem(409, 'ALREADY_EXISTS');
      const record: PlatformRecord = {
        id: input.id,
        name: input.name,
        color: input.color,
        state: stateOf(input.active),
        managementUrl: ConfigurationService.url(input.managementUrl),
        commissionRateBp: input.commissionRateBp ?? null,
        commissionVatBp: input.commissionVatBp ?? null,
        taxCollector: input.taxCollector ?? null,
        position: nextPosition(s.platforms),
        createdAt: at,
        updatedAt: at,
      };
      return { change: { platforms: [{ record, create: true }] }, result: record };
    });
    return { version, platform: toPlatformConfig(result) };
  }

  private static existing<T extends { id: string; state: string }>(items: T[], id: string) {
    const item = items.find((i) => i.id === id && i.state !== 'deleted');
    if (!item) throw new HttpProblem(404, 'NOT_FOUND');
    return item;
  }

  async updatePlatform(expectedVersion: number, id: string, input: PlatformUpdate) {
    const { version, result } = await this.write(expectedVersion, async (s, at) => {
      const current = ConfigurationService.existing(s.platforms, id);
      const record: PlatformRecord = {
        ...current,
        name: input.name,
        color: input.color,
        state: stateOf(input.active),
        managementUrl: ConfigurationService.url(input.managementUrl),
        updatedAt: at,
      };
      return { change: { platforms: [{ record, create: false }] }, result: record };
    });
    return { version, platform: toPlatformConfig(result) };
  }

  async createOption(expectedVersion: number, input: OptionCreate) {
    const { version, result } = await this.write(expectedVersion, async (s, at) => {
      if (s.options.some((o) => o.id === input.id)) throw new HttpProblem(409, 'ALREADY_EXISTS');
      const record: OptionRecord = {
        id: input.id,
        name: input.name,
        state: stateOf(input.active),
        position: nextPosition(s.options),
        createdAt: at,
        updatedAt: at,
      };
      return { change: { options: [{ record, create: true }] }, result: record };
    });
    return { version, option: toOption(result) };
  }

  async updateOption(expectedVersion: number, id: string, input: OptionUpdate) {
    const { version, result } = await this.write(expectedVersion, async (s, at) => {
      const current = ConfigurationService.existing(s.options, id);
      const record: OptionRecord = {
        ...current,
        name: input.name,
        state: stateOf(input.active),
        updatedAt: at,
      };
      return { change: { options: [{ record, create: false }] }, result: record };
    });
    return { version, option: toOption(result) };
  }

  deletePlatform(expectedVersion: number, id: string) {
    return this.remove(expectedVersion, id, 'platforms', (r) => r.platformIds);
  }

  deleteOption(expectedVersion: number, id: string) {
    return this.remove(expectedVersion, id, 'options', (r) => r.optionIds);
  }

  /** Suppression logique (ADR-067), refusée si l'élément est utilisé par une réservation. */
  private async remove(
    expectedVersion: number,
    id: string,
    kind: 'platforms' | 'options',
    used: (r: Awaited<ReturnType<PlanningRepository['references']>>) => Set<string>,
  ) {
    const { version } = await this.write(expectedVersion, async (s, at) => {
      const current = ConfigurationService.existing<PlatformRecord | OptionRecord>(s[kind], id);
      if (used(await this.o.planning.references()).has(id)) throw new HttpProblem(409, 'IN_USE');
      const record = { ...current, state: 'deleted' as const, updatedAt: at };
      return { change: { [kind]: [{ record, create: false }] } as Change, result: null };
    });
    // Double vérification après écriture : une réservation créée entre-temps (autre processus)
    // fait repasser l'élément à l'état Désactivée, sans jamais laisser de référence orpheline.
    if (!used(await this.o.planning.references()).has(id)) return { version };
    return this.mutex.run(async () => {
      for (let attempt = 0; attempt < 5; attempt++) {
        const s = await this.read();
        const current = s[kind].find((i) => i.id === id);
        if (!current || current.state !== 'deleted') break;
        const record = {
          ...current,
          state: 'disabled' as const,
          updatedAt: this.now().toISOString(),
        };
        try {
          await this.o.configuration.commit({
            base: s,
            [kind]: [{ record, create: false }],
            updatedAt: record.updatedAt,
          });
          break;
        } catch (err) {
          if (!(err instanceof VersionConflictError)) throw err;
        }
      }
      throw new HttpProblem(409, 'IN_USE', 'Élément utilisé par une réservation : désactivé');
    });
  }

  private assets(): BlobStore {
    if (!this.o.assets) throw new HttpProblem(503, 'SERVICE_UNAVAILABLE');
    return this.o.assets;
  }

  /** Logo en vigueur (V0.3.5.0) ; 404 s'il n'y en a pas. */
  async logo() {
    const s = await this.read();
    const found = s.settings.logoBlob ? await this.assets().get(s.settings.logoBlob) : null;
    if (!found) throw new HttpProblem(404, 'NOT_FOUND');
    return found;
  }

  /**
   * Nouveau logo (décision 4 de V0.3.5.0) : image vérifiée sur son contenu, enregistrée sous un nom
   * unique, puis paramètres mis à jour dans la transaction de la configuration ; l'ancien blob
   * n'est supprimé qu'ensuite. Si la configuration n'est pas enregistrée (version périmée,
   * maintenance), le nouveau blob est retiré : le logo en vigueur ne change pas et ne pointe
   * jamais vers une image absente. Issue incertaine (panne) : le nouveau blob est conservé.
   */
  async updateLogo(expectedVersion: number, data: Buffer, declaredType: string | undefined) {
    if (data.length > LOGO_MAX_BYTES) throw new HttpProblem(413, 'PAYLOAD_TOO_LARGE');
    const type = detectImageType(data);
    if (!type || type !== declaredType)
      throw new HttpProblem(400, 'INVALID_IMAGE', 'Image PNG, JPEG ou WebP attendue.');
    const assets = this.assets();
    const name = `logo-${randomUUID()}`;
    let previous: string | null = null;
    let uploaded = false;
    try {
      const { version } = await this.write(expectedVersion, async (s, at) => {
        previous = s.settings.logoBlob;
        await assets.put(name, data, type);
        uploaded = true;
        const settings = { ...s.settings, logoBlob: name, logoContentType: type, updatedAt: at };
        return { change: { settings }, result: null };
      });
      if (previous) await assets.delete(previous).catch(() => undefined);
      return { version, logoContentType: type };
    } catch (err) {
      if (uploaded && err instanceof HttpProblem) await assets.delete(name).catch(() => undefined);
      throw err;
    }
  }

  /** Suppression du logo : paramètres d'abord, blob ensuite ; 404 s'il n'y en a pas. */
  async deleteLogo(expectedVersion: number) {
    const assets = this.assets();
    let previous: string | null = null;
    const { version } = await this.write(expectedVersion, async (s, at) => {
      previous = s.settings.logoBlob;
      if (!previous) throw new HttpProblem(404, 'NOT_FOUND');
      const settings = { ...s.settings, logoBlob: null, logoContentType: null, updatedAt: at };
      return { change: { settings }, result: null };
    });
    if (previous) await assets.delete(previous).catch(() => undefined);
    return { version, logoContentType: null };
  }
}
