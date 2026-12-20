/**
 * Modèle de la configuration côté serveur (V0.3.3.0, DATA_MODEL.md, AB03, AB19, AB20) : paramètres
 * (une entité), plateformes et options (une entité chacune, état technique Active, Désactivée ou
 * Supprimée), marqueur de version et entité technique SYSTEM. Les règles et valeurs initiales sont
 * celles de `shared` (AB06) : le backend reconstitue l'objet `Settings` du frontend pour les valider.
 */
import {
  type AccommodationOption,
  defaults,
  type PlatformConfig,
  type Settings,
} from '@monptisejour/shared/settings';
import { type ChecklistTemplate, EMPTY_TEMPLATE } from '@monptisejour/shared/checklist';
import { EMPTY_TASK_SETTINGS, type TaskSettings } from '@monptisejour/shared/tasks';

/** Version du schéma des entités du serveur : prolonge les formats de données 1 à 7 (ADR-025). */
export const STORAGE_SCHEMA_VERSION = 8;

/** État technique d'une plateforme ou d'une option (ADR-067). */
export type ItemState = 'active' | 'disabled' | 'deleted';
export const ITEM_STATES: readonly ItemState[] = ['active', 'disabled', 'deleted'];

/** Plafond technique des plateformes et options, éléments supprimés compris (décision D2). */
export const MAX_STORED_ITEMS = 500;

export type Timestamps = { createdAt: string; updatedAt: string };

/**
 * Paramètres de l'entité SETTINGS : `Settings` sans plateformes, options, logo (Blob Storage) ni
 * checklist par défaut (entité CHECKLIST_TEMPLATE, V0.9.2.0) ni gestion des tâches (entité
 * TASK_SETTINGS, V0.9.3.0).
 */
export type SettingsRecord = Omit<
  Settings,
  'platforms' | 'options' | 'logo' | 'preparation' | 'tasks'
> & {
  /** Type du logo stocké dans Blob Storage (V0.3.5.0) ; null : aucun logo. */
  logoContentType: string | null;
  /**
   * Nom du blob du logo en vigueur (V0.3.5.0, nom unique par envoi) : interne, jamais exposé au
   * client ; absent des entités antérieures (aucune migration nécessaire).
   */
  logoBlob: string | null;
} & Timestamps;

export type PlatformRecord = Omit<PlatformConfig, 'active'> & {
  state: ItemState;
  position: number;
} & Timestamps;

export type OptionRecord = Omit<AccommodationOption, 'active'> & {
  state: ItemState;
  position: number;
} & Timestamps;

/**
 * Restauration en cours (V0.3.6.0, ADR-043, BACKUP_RESTORE.md) : sauvegarde source et son
 * empreinte, sauvegarde préalable, phase et tentatives. Conservée dans SYSTEM pour reprendre
 * après une interruption ; `fallback` : restauration de la sauvegarde préalable après trois échecs.
 */
export type RestoreState = {
  id: string;
  source: string;
  sha256: string;
  preRestore: string | null;
  preRestoreSha256: string | null;
  phase: 'restore' | 'fallback';
  attempts: number;
  startedAt: string;
};

/** Entité technique SYSTEM (ADR-068) : jamais modifiable par le frontend, jamais restaurée. */
export type SystemRecord = {
  schemaVersion: number;
  /** Mode maintenance persistant ; null : inactif. */
  maintenance: { reason: string; since: string } | null;
  /** Restauration en cours (V0.3.6.0) ; absente : aucune. */
  restore?: RestoreState;
  updatedAt: string;
};

export type ConfigurationSnapshot = {
  /** Version de la configuration (compteur du marqueur CONFIG_VERSION, exposé au client). */
  version: number;
  /** ETag interne du marqueur, jamais exposé (décision D3). */
  markerEtag: string;
  settings: SettingsRecord;
  /** Toutes les plateformes, supprimées comprises, par position. */
  platforms: PlatformRecord[];
  options: OptionRecord[];
  /** Checklist par défaut (V0.9.2.0) ; entité absente : modèle vide et désactivé. */
  preparation: ChecklistTemplate;
  /** Gestion des tâches (V0.9.3.0) ; entité absente : désactivée, sans catégorie. */
  tasks: TaskSettings;
  system: SystemRecord;
};

/** État technique correspondant au booléen `active` du frontend. */
export const stateOf = (active: boolean): ItemState => (active ? 'active' : 'disabled');

const visible = <T extends { state: ItemState }>(items: T[]) =>
  items.filter((i) => i.state !== 'deleted');

/** Plateforme au format du frontend (`active` : état Active). */
export function toPlatformConfig(p: PlatformRecord): PlatformConfig {
  const out: PlatformConfig = {
    id: p.id,
    name: p.name,
    color: p.color,
    active: p.state === 'active',
    commissionRateBp: p.commissionRateBp,
    commissionVatBp: p.commissionVatBp,
    taxCollector: p.taxCollector,
  };
  if (p.managementUrl) out.managementUrl = p.managementUrl;
  return out;
}

export const toOption = (o: OptionRecord): AccommodationOption => ({
  id: o.id,
  name: o.name,
  active: o.state === 'active',
});

/** Paramètres publics, sans les horodatages techniques ni le nom interne du blob du logo. */
export function publicSettings(s: SettingsRecord) {
  const { createdAt: _c, updatedAt: _u, logoBlob: _b, ...rest } = s;
  return rest;
}

/**
 * Objet `Settings` du frontend reconstitué (éléments supprimés exclus, logo vide) : validé par
 * `validSettings` de `shared`, sans réimplémenter les règles.
 */
export function toSettings(
  settings: SettingsRecord,
  platforms: PlatformRecord[],
  options: OptionRecord[],
  preparation: ChecklistTemplate = EMPTY_TEMPLATE,
  tasks: TaskSettings = EMPTY_TASK_SETTINGS,
): Settings {
  const s = publicSettings(settings);
  const { logoContentType: _logo, ...rest } = s;
  return {
    ...rest,
    logo: '',
    platforms: visible(platforms).map(toPlatformConfig),
    options: visible(options).map(toOption),
    preparation: structuredClone(preparation),
    tasks: structuredClone(tasks),
  };
}

/** Valeurs initiales (ADR-056) : paramètres et plateformes prédéfinies de `shared`, aucune option. */
export function initialConfiguration(now: string) {
  const {
    platforms,
    options: _options,
    logo: _logo,
    preparation: _preparation,
    tasks: _tasks,
    ...settings
  } = structuredClone(defaults) as Settings;
  return {
    settings: {
      ...settings,
      logoContentType: null,
      logoBlob: null,
      createdAt: now,
      updatedAt: now,
    },
    platforms: platforms.map(
      ({ active, ...p }, position): PlatformRecord => ({
        ...p,
        state: stateOf(active),
        position,
        createdAt: now,
        updatedAt: now,
      }),
    ),
    system: { schemaVersion: STORAGE_SCHEMA_VERSION, maintenance: null, updatedAt: now },
  };
}
