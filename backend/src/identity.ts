/**
 * Identité et autorisation (AB10, ADR-007, ADR-032). Un seul niveau d'autorisation : tout
 * utilisateur authentifié et présent dans la liste des identités autorisées.
 *
 * - easyauth : identité lue uniquement dans les en-têtes injectés par Easy Auth d'App Service
 *   (`X-MS-CLIENT-PRINCIPAL-ID`, identifiant d'objet Entra ID, et `X-MS-CLIENT-PRINCIPAL-NAME`).
 *   La plateforme écarte les en-têtes de ce nom envoyés par le client (confirmé au POC Azure du
 *   14 décembre 2026, docs/analysis/POC_0.3.2.x.md).
 * - local : identité simulée de la configuration, interdite en production (config.ts).
 */
import type { RequestHandler } from 'express';
import type { Config } from './config';
import type { Logger } from './logger';
import { sendProblem } from './problem';

export type User = { objectId: string; name: string };

export const PRINCIPAL_ID_HEADER = 'x-ms-client-principal-id';
export const PRINCIPAL_NAME_HEADER = 'x-ms-client-principal-name';

/** Identité de la requête, ou null si aucune. */
export function readIdentity(
  config: Config,
  header: (name: string) => string | undefined,
): User | null {
  if (config.authMode === 'local') return config.localUser;
  const objectId = header(PRINCIPAL_ID_HEADER)?.trim();
  if (!objectId) return null;
  return { objectId, name: header(PRINCIPAL_NAME_HEADER)?.trim().slice(0, 200) || objectId };
}

/** Adresse de connexion Easy Auth (Microsoft Entra ID). */
export const LOGIN_PATH = '/.auth/login/aad';

/**
 * Pages de l'application sans session (V0.4.1.0, ADR-007, décision du 15 décembre 2026 : Easy Auth
 * en « anonyme autorisé ») : redirection vers la connexion, retour à l'adresse demandée. Jamais sur
 * `/api` (401 produit par le backend, ADR-065). Adresse de retour limitée aux chemins locaux.
 */
export function loginRedirect(config: Config): RequestHandler {
  return (req, res, next) => {
    if (readIdentity(config, (name) => req.get(name))) return next();
    const target =
      req.originalUrl.startsWith('/') && !req.originalUrl.startsWith('//') ? req.originalUrl : '/';
    res.set('Cache-Control', 'no-store');
    res.redirect(302, `${LOGIN_PATH}?post_login_redirect_uri=${encodeURIComponent(target)}`);
  };
}

/** 401 sans identité, 403 (tracé) si l'identité n'est pas autorisée. */
export function authenticate(config: Config, logger: Logger): RequestHandler {
  const allowed = new Set(config.allowedUserObjectIds);
  return (req, res, next) => {
    const user = readIdentity(config, (name) => req.get(name));
    if (!user) return sendProblem(res, 401, 'UNAUTHENTICATED');
    if (!allowed.has(user.objectId.toLowerCase())) {
      logger.trace({
        operation: 'access',
        result: 'denied',
        traceId: String(res.locals.traceId),
        userObjectId: user.objectId,
      });
      return sendProblem(res, 403, 'FORBIDDEN');
    }
    res.locals.user = user;
    next();
  };
}
