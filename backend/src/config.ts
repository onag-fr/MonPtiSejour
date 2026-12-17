/**
 * Configuration technique du backend (ADR-033) : variables d'environnement, validées au
 * démarrage. Les paramètres métier ne sont pas ici (table Configuration, V0.3.3.0). Démarrage
 * refusé si la configuration est incohérente, en particulier l'identité simulée (ADR-032) ou un
 * stockage autre qu'Azure en production (ADR-031).
 */
import { z } from 'zod';

export type AuthMode = 'easyauth' | 'local';
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

/**
 * Stockage (V0.3.3.0, AB15) : mémoire (par défaut hors production, tests), Azurite (développement
 * et tests d'intégration) ou Azure Storage par identité managée (seul admis en production). Le
 * préfixe de tables isole les données de développement, de démonstration et de test ; il est
 * interdit en production.
 */
export type StorageConfig =
  | { kind: 'memory' }
  | { kind: 'azurite'; tablePrefix: string }
  | {
      kind: 'azure';
      tablePrefix: string;
      dataAccount: string;
      /** Compte de sauvegarde (V0.3.6.0, AB11 : France South, repli North Europe). */
      backupAccount: string;
      managedIdentityClientId: string;
    };

export type Config = {
  env: 'production' | 'development' | 'test';
  port: number;
  authMode: AuthMode;
  /** Identifiants d'objet Entra ID autorisés (AB10). */
  allowedUserObjectIds: string[];
  /** Identité simulée (mode local uniquement). */
  localUser: { objectId: string; name: string } | null;
  /** Origines autorisées pour les écritures (contrôle CSRF, ADR-042). */
  publicOrigins: string[];
  /** Dossier du frontend compilé servi par Express ; null : non servi (développement). */
  frontendDist: string | null;
  logLevel: LogLevel;
  storage: StorageConfig;
  /**
   * Heure de départ simulée (démonstration, V0.4.6.0, décision D3) ; null : heure réelle.
   * Interdite en production, comme l'identité simulée.
   */
  simulatedNow: string | null;
};

/** Horloge du serveur, partagée par tous ses services. */
export type ServerClock = {
  now: () => Date;
  /**
   * Déplace l'heure simulée (démonstration uniquement, V0.4.6.1) ; null avec l'heure réelle :
   * aucun moyen de modifier l'heure hors démonstration.
   */
  set: ((instant: Date) => void) | null;
};

/**
 * Horloge du serveur : heure réelle, ou heure simulée qui part de `simulatedNow` au démarrage et
 * avance au rythme réel (horodatages distincts pour les sauvegardes successives) ; en
 * démonstration, l'heure peut être déplacée et avance ensuite au même rythme.
 */
export function createClock(c: Pick<Config, 'simulatedNow'>, start = Date.now()): ServerClock {
  if (!c.simulatedNow) return { now: () => new Date(), set: null };
  let base = Date.parse(c.simulatedNow);
  let origin = start;
  return {
    now: () => new Date(base + (Date.now() - origin)),
    set: (instant) => {
      base = instant.getTime();
      origin = Date.now();
    },
  };
}

/** Fonction « maintenant » de l'horloge du serveur. */
export const clockOf = (c: Pick<Config, 'simulatedNow'>, start = Date.now()) =>
  createClock(c, start).now;

export class ConfigError extends Error {
  constructor(readonly issues: string[]) {
    super('Configuration invalide : ' + issues.join(' ; '));
  }
}

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Identité simulée par défaut en développement : jamais un identifiant réel. */
export const DEFAULT_LOCAL_USER_ID = '00000000-0000-4000-8000-000000000001';
const DEV_ORIGINS = ['http://localhost:5173', 'http://localhost:3000'];
const STORAGE_ACCOUNT = /^[a-z0-9]{3,24}$/;
const TABLE_PREFIX = /^[a-z][a-z0-9]{0,19}$/;

const list = (v: string | undefined) =>
  (v ?? '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

const schema = z.object({
  NODE_ENV: z.enum(['production', 'development', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  AUTH_MODE: z.enum(['easyauth', 'local']).optional(),
  ALLOWED_USER_OBJECT_IDS: z.string().optional(),
  LOCAL_USER_OBJECT_ID: z.string().optional(),
  LOCAL_USER_NAME: z.string().max(200).optional(),
  PUBLIC_ORIGIN: z.string().optional(),
  FRONTEND_DIST: z.string().optional(),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).optional(),
  STORAGE_BACKEND: z.enum(['memory', 'azurite', 'azure']).optional(),
  TABLE_PREFIX: z.string().optional(),
  STORAGE_ACCOUNT_DATA: z.string().optional(),
  STORAGE_ACCOUNT_BACKUP: z.string().optional(),
  AZURE_CLIENT_ID: z.string().optional(),
  SIMULATED_NOW: z.string().optional(),
});

/** Lit et valide la configuration ; lève une ConfigError détaillée si elle est incohérente. */
export function loadConfig(env: Record<string, string | undefined>): Config {
  const parsed = schema.safeParse(env);
  if (!parsed.success)
    throw new ConfigError(parsed.error.issues.map((i) => `${i.path.join('.')} : ${i.message}`));
  const e = parsed.data;
  const production = e.NODE_ENV === 'production';
  const issues: string[] = [];
  const authMode: AuthMode = e.AUTH_MODE ?? (production ? 'easyauth' : 'local');
  if (production && authMode === 'local')
    issues.push('AUTH_MODE=local (identité simulée) interdit en production');

  let localUser: Config['localUser'] = null;
  if (authMode === 'local') {
    const objectId = e.LOCAL_USER_OBJECT_ID ?? DEFAULT_LOCAL_USER_ID;
    if (!GUID.test(objectId)) issues.push('LOCAL_USER_OBJECT_ID doit être un GUID');
    localUser = { objectId, name: e.LOCAL_USER_NAME ?? 'Utilisateur local' };
  }

  const allowed = list(e.ALLOWED_USER_OBJECT_IDS);
  if (allowed.some((id) => !GUID.test(id)))
    issues.push('ALLOWED_USER_OBJECT_IDS : chaque identifiant doit être un GUID');
  if (!allowed.length && localUser) allowed.push(localUser.objectId);
  if (!allowed.length) issues.push('ALLOWED_USER_OBJECT_IDS est obligatoire');
  if (allowed.length > 10) issues.push('ALLOWED_USER_OBJECT_IDS : 10 identifiants au plus');

  const origins = list(e.PUBLIC_ORIGIN);
  if (!origins.length && production) issues.push('PUBLIC_ORIGIN est obligatoire en production');
  const publicOrigins = origins.length ? origins : production ? [] : DEV_ORIGINS;
  for (const o of publicOrigins) {
    let valid = false;
    try {
      const u = new URL(o);
      valid =
        u.origin === o && (u.protocol === 'https:' || (!production && u.protocol === 'http:'));
    } catch {
      valid = false;
    }
    if (!valid) issues.push(`PUBLIC_ORIGIN invalide : ${o.slice(0, 100)}`);
  }

  const kind = e.STORAGE_BACKEND ?? (production ? 'azure' : 'memory');
  const tablePrefix = e.TABLE_PREFIX ?? '';
  if (production && kind !== 'azure')
    issues.push(`STORAGE_BACKEND=${kind} interdit en production (Azure Storage uniquement)`);
  if (production && tablePrefix) issues.push('TABLE_PREFIX interdit en production');
  if (tablePrefix && !TABLE_PREFIX.test(tablePrefix))
    issues.push('TABLE_PREFIX : lettres minuscules et chiffres, 20 caractères au plus');
  let storage: StorageConfig;
  if (kind === 'azure') {
    const dataAccount = e.STORAGE_ACCOUNT_DATA ?? '';
    const managedIdentityClientId = e.AZURE_CLIENT_ID ?? '';
    if (!STORAGE_ACCOUNT.test(dataAccount))
      issues.push('STORAGE_ACCOUNT_DATA : nom de compte de stockage invalide ou absent');
    const backupAccount = e.STORAGE_ACCOUNT_BACKUP ?? '';
    if (!STORAGE_ACCOUNT.test(backupAccount))
      issues.push('STORAGE_ACCOUNT_BACKUP : nom de compte de stockage invalide ou absent');
    else if (backupAccount === dataAccount)
      issues.push('STORAGE_ACCOUNT_BACKUP doit désigner un compte distinct du compte métier');
    if (!GUID.test(managedIdentityClientId))
      issues.push('AZURE_CLIENT_ID doit être le GUID de l’identité managée de données');
    storage = { kind, tablePrefix, dataAccount, backupAccount, managedIdentityClientId };
  } else storage = kind === 'azurite' ? { kind, tablePrefix } : { kind };

  // Heure simulée (démonstration) : date ISO 8601 avec fuseau, jamais en production.
  const simulatedNow = e.SIMULATED_NOW || null;
  if (simulatedNow && production)
    issues.push('SIMULATED_NOW (heure simulée) interdit en production');
  else if (
    simulatedNow &&
    (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(simulatedNow) ||
      Number.isNaN(Date.parse(simulatedNow)))
  )
    issues.push('SIMULATED_NOW : date et heure ISO 8601 avec fuseau attendues');

  if (issues.length) throw new ConfigError(issues);
  return {
    env: e.NODE_ENV,
    port: e.PORT,
    authMode,
    allowedUserObjectIds: allowed.map((id) => id.toLowerCase()),
    localUser,
    publicOrigins,
    frontendDist: e.FRONTEND_DIST || null,
    logLevel: e.LOG_LEVEL ?? (production ? 'info' : 'debug'),
    storage,
    simulatedNow,
  };
}
