/**
 * Correspondance entre le modèle de la configuration et les entités de la table Configuration,
 * partition CONFIGURATION (DATA_MODEL.md) : propriétés plates, structures en JSON, valeur nulle
 * non stockée, `schemaVersion` et horodatages techniques sur chaque entité. Une entité illisible
 * (écrite hors de l'application) lève une erreur plutôt que d'être interprétée.
 */
import type { TaxCollector, TouristTaxRule } from '@monptisejour/shared/finance';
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
import type { EntityProperties, EntityValue } from '../storage/partitionStore';
import {
  ITEM_STATES,
  type ItemState,
  type OptionRecord,
  type PlatformRecord,
  type RestoreState,
  type SettingsRecord,
  STORAGE_SCHEMA_VERSION,
  type SystemRecord,
} from './model';

export const CONFIGURATION_TABLE = 'Configuration';
export const CONFIGURATION_PARTITION = 'CONFIGURATION';
export const SETTINGS_KEY = 'SETTINGS';
export const CONFIG_VERSION_KEY = 'CONFIG_VERSION';
export const SYSTEM_KEY = 'SYSTEM';
export const PLATFORM_PREFIX = 'PLATFORM_';
export const OPTION_PREFIX = 'OPTION_';
/** Checklist par défaut de la préparation de l'hébergement (V0.9.2.0) ; créée à la première écriture. */
export const CHECKLIST_TEMPLATE_KEY = 'CHECKLIST_TEMPLATE';
/** Gestion des tâches : activation et catégories (V0.9.3.0, T2) ; créée à la première écriture. */
export const TASK_SETTINGS_KEY = 'TASK_SETTINGS';

type Props = Record<string, EntityValue>;

export class EntityFormatError extends Error {
  constructor(rowKey: string, property: string) {
    super(`Entité ${rowKey} illisible : ${property}`);
  }
}

const str = (rowKey: string, p: Props, k: string): string => {
  if (typeof p[k] !== 'string') throw new EntityFormatError(rowKey, k);
  return p[k] as string;
};
const num = (rowKey: string, p: Props, k: string): number => {
  if (typeof p[k] !== 'number') throw new EntityFormatError(rowKey, k);
  return p[k] as number;
};
const optNum = (rowKey: string, p: Props, k: string): number | null =>
  p[k] === undefined ? null : num(rowKey, p, k);
const bool = (rowKey: string, p: Props, k: string): boolean => {
  if (typeof p[k] !== 'boolean') throw new EntityFormatError(rowKey, k);
  return p[k] as boolean;
};
const state = (rowKey: string, p: Props): ItemState => {
  const v = p.state;
  if (!ITEM_STATES.includes(v as ItemState)) throw new EntityFormatError(rowKey, 'state');
  return v as ItemState;
};
const collector = (rowKey: string, p: Props): TaxCollector | null => {
  const v = p.taxCollector;
  if (v === undefined) return null;
  if (v !== 'platform' && v !== 'host') throw new EntityFormatError(rowKey, 'taxCollector');
  return v;
};
const nn = <T>(v: T | null) => (v === null ? undefined : v);

export function settingsToEntity(s: SettingsRecord): EntityProperties {
  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    appName: s.appName,
    propertyName: s.propertyName,
    capacity: s.capacity,
    adults: s.adults,
    children: s.children,
    babies: s.babies,
    vehicles: s.vehicles,
    minNights: s.minNights,
    arrival: s.arrival,
    departure: s.departure,
    prep: s.prep,
    primary: s.primary,
    nav: s.nav,
    pricing_weekdayNightCents: nn(s.pricing.weekdayNightCents),
    pricing_weekendNightCents: nn(s.pricing.weekendNightCents),
    pricing_cleaningCents: nn(s.pricing.cleaningCents),
    touristTaxRulesJson: JSON.stringify(s.touristTaxRules),
    trackPayments: s.trackPayments,
    logoContentType: nn(s.logoContentType),
    logoBlob: nn(s.logoBlob),
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
  };
}

export function settingsFromEntity(p: Props): SettingsRecord {
  const k = SETTINGS_KEY;
  let rules: TouristTaxRule[];
  try {
    rules = JSON.parse(str(k, p, 'touristTaxRulesJson')) as TouristTaxRule[];
  } catch {
    throw new EntityFormatError(k, 'touristTaxRulesJson');
  }
  return {
    appName: str(k, p, 'appName'),
    propertyName: str(k, p, 'propertyName'),
    capacity: num(k, p, 'capacity'),
    adults: num(k, p, 'adults'),
    children: num(k, p, 'children'),
    babies: num(k, p, 'babies'),
    vehicles: num(k, p, 'vehicles'),
    minNights: num(k, p, 'minNights'),
    arrival: str(k, p, 'arrival'),
    departure: str(k, p, 'departure'),
    prep: num(k, p, 'prep'),
    primary: str(k, p, 'primary'),
    nav: str(k, p, 'nav'),
    pricing: {
      weekdayNightCents: optNum(k, p, 'pricing_weekdayNightCents'),
      weekendNightCents: optNum(k, p, 'pricing_weekendNightCents'),
      cleaningCents: optNum(k, p, 'pricing_cleaningCents'),
    },
    touristTaxRules: rules,
    trackPayments: bool(k, p, 'trackPayments'),
    logoContentType: p.logoContentType === undefined ? null : str(k, p, 'logoContentType'),
    logoBlob: p.logoBlob === undefined ? null : str(k, p, 'logoBlob'),
    createdAt: str(k, p, 'createdAt'),
    updatedAt: str(k, p, 'updatedAt'),
  };
}

export function templateToEntity(t: ChecklistTemplate, updatedAt: string): EntityProperties {
  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    enabled: t.enabled,
    categoriesJson: JSON.stringify(t.categories),
    tasksJson: JSON.stringify(t.tasks),
    updatedAt,
  };
}

export function templateFromEntity(p: Props): ChecklistTemplate {
  const k = CHECKLIST_TEMPLATE_KEY;
  let t: ChecklistTemplate;
  try {
    t = {
      enabled: bool(k, p, 'enabled'),
      categories: JSON.parse(str(k, p, 'categoriesJson')) as ChecklistTemplate['categories'],
      tasks: JSON.parse(str(k, p, 'tasksJson')) as ChecklistTemplate['tasks'],
    };
  } catch (err) {
    if (err instanceof EntityFormatError) throw err;
    throw new EntityFormatError(k, 'categoriesJson/tasksJson');
  }
  if (templateErrors(t).length) throw new EntityFormatError(k, 'contenu');
  return pickTemplate(t);
}

export function taskSettingsToEntity(s: TaskSettings, updatedAt: string): EntityProperties {
  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    enabled: s.enabled,
    categoriesJson: JSON.stringify(s.categories),
    updatedAt,
  };
}

export function taskSettingsFromEntity(p: Props): TaskSettings {
  const k = TASK_SETTINGS_KEY;
  let s: TaskSettings;
  try {
    s = {
      enabled: bool(k, p, 'enabled'),
      categories: JSON.parse(str(k, p, 'categoriesJson')) as TaskSettings['categories'],
    };
  } catch (err) {
    if (err instanceof EntityFormatError) throw err;
    throw new EntityFormatError(k, 'categoriesJson');
  }
  if (taskSettingsErrors(s).length) throw new EntityFormatError(k, 'contenu');
  return pickTaskSettings(s);
}

export function platformToEntity(r: PlatformRecord): EntityProperties {
  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    id: r.id,
    name: r.name,
    color: r.color,
    state: r.state,
    managementUrl: r.managementUrl || undefined,
    commissionRateBp: nn(r.commissionRateBp),
    commissionVatBp: nn(r.commissionVatBp),
    taxCollector: nn(r.taxCollector),
    position: r.position,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

export function platformFromEntity(rowKey: string, p: Props): PlatformRecord {
  const r: PlatformRecord = {
    id: str(rowKey, p, 'id'),
    name: str(rowKey, p, 'name'),
    color: str(rowKey, p, 'color'),
    state: state(rowKey, p),
    commissionRateBp: optNum(rowKey, p, 'commissionRateBp'),
    commissionVatBp: optNum(rowKey, p, 'commissionVatBp'),
    taxCollector: collector(rowKey, p),
    position: num(rowKey, p, 'position'),
    createdAt: str(rowKey, p, 'createdAt'),
    updatedAt: str(rowKey, p, 'updatedAt'),
  };
  if (p.managementUrl !== undefined) r.managementUrl = str(rowKey, p, 'managementUrl');
  return r;
}

export function optionToEntity(r: OptionRecord): EntityProperties {
  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    id: r.id,
    name: r.name,
    state: r.state,
    position: r.position,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

export function optionFromEntity(rowKey: string, p: Props): OptionRecord {
  return {
    id: str(rowKey, p, 'id'),
    name: str(rowKey, p, 'name'),
    state: state(rowKey, p),
    position: num(rowKey, p, 'position'),
    createdAt: str(rowKey, p, 'createdAt'),
    updatedAt: str(rowKey, p, 'updatedAt'),
  };
}

export function systemToEntity(s: SystemRecord): EntityProperties {
  return {
    schemaVersion: s.schemaVersion,
    maintenanceEnabled: !!s.maintenance,
    maintenanceReason: s.maintenance?.reason,
    maintenanceSince: s.maintenance?.since,
    restoreJson: s.restore ? JSON.stringify(s.restore) : undefined,
    updatedAt: s.updatedAt,
  };
}

export function systemFromEntity(p: Props): SystemRecord {
  const k = SYSTEM_KEY;
  const system: SystemRecord = {
    schemaVersion: num(k, p, 'schemaVersion'),
    maintenance: bool(k, p, 'maintenanceEnabled')
      ? { reason: str(k, p, 'maintenanceReason'), since: str(k, p, 'maintenanceSince') }
      : null,
    updatedAt: str(k, p, 'updatedAt'),
  };
  if (p.restoreJson !== undefined) {
    let restore: unknown;
    try {
      restore = JSON.parse(str(k, p, 'restoreJson'));
    } catch {
      restore = null;
    }
    if (typeof restore !== 'object' || restore === null)
      throw new EntityFormatError(k, 'restoreJson');
    system.restore = restore as RestoreState;
  }
  return system;
}

export const markerToEntity = (version: number, updatedAt: string): EntityProperties => ({
  version,
  updatedAt,
});

export const markerVersion = (p: Props) => num(CONFIG_VERSION_KEY, p, 'version');
