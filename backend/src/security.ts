/**
 * Sécurité HTTP (ADR-042) : en-têtes Helmet avec une politique de sécurité du contenu adaptée à
 * l'interface actuelle, protection CSRF des écritures (origine et en-tête personnalisé) et
 * absence de cache pour l'API. Pas de CORS : frontend et API sont sur la même origine.
 */
import type { RequestHandler } from 'express';
import helmet from 'helmet';
import type { Config } from './config';
import { sendProblem } from './problem';

/** En-tête obligatoire des écritures de l'interface ; un formulaire d'un autre site ne peut pas l'envoyer. */
export const CLIENT_HEADER = 'x-monptisejour-request';

export function securityHeaders(): RequestHandler {
  return helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        // Couleurs des plateformes et du thème appliquées en attribut style par React.
        styleSrc: ["'self'", "'unsafe-inline'"],
        // Logo personnalisé (data URL) et téléchargements générés localement.
        imgSrc: ["'self'", 'data:', 'blob:'],
        fontSrc: ["'self'"],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
    // Ouverture des URL de gestion des plateformes (noopener noreferrer) : comportement inchangé.
    referrerPolicy: { policy: 'no-referrer' },
  });
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** Écritures acceptées seulement depuis une origine autorisée, avec l'en-tête de l'interface. */
export function csrfProtection(config: Config): RequestHandler {
  const origins = new Set(config.publicOrigins);
  return (req, res, next) => {
    if (SAFE_METHODS.has(req.method)) return next();
    const origin = req.get('origin');
    if (!origin || !origins.has(origin) || req.get(CLIENT_HEADER) !== '1')
      return sendProblem(res, 403, 'CSRF_REJECTED');
    next();
  };
}

/** Aucune réponse de l'API n'est mise en cache (données personnelles et financières). */
export const noStore: RequestHandler = (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
};
