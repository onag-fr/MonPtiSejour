/**
 * Erreurs HTTP au format RFC 9457 (ADR-038) : `application/problem+json`, code stable et
 * identifiant de corrélation, sans aucun détail technique sensible (pile, message interne).
 */
import type { ErrorRequestHandler, RequestHandler, Response } from 'express';
import type { Problem } from './contracts';
import type { Logger } from './logger';

export const PROBLEM_TYPE_PREFIX = 'urn:monptisejour:problem:';

const TITLES: Record<number, string> = {
  400: 'Requête invalide',
  401: 'Authentification requise',
  403: 'Accès refusé',
  404: 'Ressource introuvable',
  409: 'Conflit',
  412: 'Version périmée',
  413: 'Contenu trop volumineux',
  428: 'Version requise',
  500: 'Erreur interne',
  503: 'Service indisponible',
};

/** Erreur métier ou technique destinée au client, avec un code stable. */
export class HttpProblem extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly detail?: string,
    /** Membres d'extension RFC 9457 (V0.3.4.0 : `conflicts`, `issues`), sans donnée personnelle. */
    readonly extensions?: ProblemExtensions,
  ) {
    super(code);
  }
}

export type ProblemExtensions = Pick<Problem, 'conflicts' | 'issues'>;

export function sendProblem(
  res: Response,
  status: number,
  code: string,
  detail?: string,
  extensions?: ProblemExtensions,
) {
  const body: Problem = {
    ...extensions,
    type: PROBLEM_TYPE_PREFIX + code,
    title: TITLES[status] ?? 'Erreur',
    status,
    code,
    ...(detail ? { detail } : {}),
    traceId: String(res.locals.traceId ?? ''),
  };
  res.status(status).type('application/problem+json').json(body);
}

/** Route d'API inconnue. */
export const apiNotFound: RequestHandler = (_req, res) => sendProblem(res, 404, 'NOT_FOUND');

type BodyParserError = { type?: string; status?: number };

/** Gestionnaire d'erreurs final : jamais de pile ni de message interne dans la réponse. */
export function errorHandler(logger: Logger): ErrorRequestHandler {
  return (err: unknown, _req, res, next) => {
    if (res.headersSent) return next(err);
    if (err instanceof HttpProblem)
      return sendProblem(res, err.status, err.code, err.detail, err.extensions);
    const parser = (err ?? {}) as BodyParserError;
    if (parser.type === 'entity.too.large') return sendProblem(res, 413, 'PAYLOAD_TOO_LARGE');
    if (parser.type === 'entity.parse.failed') return sendProblem(res, 400, 'INVALID_JSON');
    // Seul le type d'erreur est journalisé : un message peut contenir des données (ADR-063).
    logger.error('unexpected_error', {
      traceId: String(res.locals.traceId ?? ''),
      errorName: err instanceof Error ? err.name : typeof err,
    });
    sendProblem(res, 500, 'INTERNAL_ERROR');
  };
}
