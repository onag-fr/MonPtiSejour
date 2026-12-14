/**
 * Configuration technique du backend (ADR-033) : variables d'environnement, validées au
 * démarrage. Les paramètres métier ne sont pas ici (table Configuration, V0.3.3.0). Démarrage
 * refusé si la configuration est incohérente, en particulier l'identité simulée en production
 * (ADR-032).
 */
import { z } from 'zod';

export type AuthMode = 'easyauth' | 'local';
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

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
};

export class ConfigError extends Error {
  constructor(readonly issues: string[]) {
    super('Configuration invalide : ' + issues.join(' ; '));
  }
}

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Identité simulée par défaut en développement : jamais un identifiant réel. */
export const DEFAULT_LOCAL_USER_ID = '00000000-0000-4000-8000-000000000001';
const DEV_ORIGINS = ['http://localhost:5173', 'http://localhost:3000'];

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
  };
}
