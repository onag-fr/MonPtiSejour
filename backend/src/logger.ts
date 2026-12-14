/**
 * Journaux JSON sur la sortie standard (ADR-046), sans dépendance. Seuls des champs techniques
 * explicitement passés sont écrits : jamais de corps de requête, de paramètres d'adresse, de
 * données de réservation, de montant, de jeton ni de secret (ADR-063). Application Insights
 * (V0.3.6.0) reprendra ces lignes.
 */
import type { RequestHandler } from 'express';
import { randomUUID } from 'node:crypto';
import type { LogLevel } from './config';

export type LogFields = Record<string, string | number | boolean | null>;
export type Logger = {
  debug(message: string, fields?: LogFields): void;
  info(message: string, fields?: LogFields): void;
  warn(message: string, fields?: LogFields): void;
  error(message: string, fields?: LogFields): void;
  /**
   * Événement de traçabilité technique (AB09) : identifiant d'objet Entra (donnée personnelle
   * pseudonymisée), opération, ressource, résultat, corrélation. Jamais échantillonné.
   */
  trace(event: {
    operation: string;
    result: 'success' | 'denied' | 'failure';
    traceId: string;
    userObjectId?: string;
    resourceId?: string;
  }): void;
};

const ORDER: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };

export function createLogger(
  level: LogLevel,
  write: (line: string) => void = (line) => process.stdout.write(line + '\n'),
  now: () => Date = () => new Date(),
): Logger {
  const log = (l: LogLevel, message: string, fields: LogFields = {}) => {
    if (ORDER[l] < ORDER[level]) return;
    write(JSON.stringify({ time: now().toISOString(), level: l, message, ...fields }));
  };
  return {
    debug: (m, f) => log('debug', m, f),
    info: (m, f) => log('info', m, f),
    warn: (m, f) => log('warn', m, f),
    error: (m, f) => log('error', m, f),
    trace: (e) =>
      write(
        JSON.stringify({
          time: now().toISOString(),
          level: 'info',
          message: 'traceability',
          operation: e.operation,
          result: e.result,
          traceId: e.traceId,
          userObjectId: e.userObjectId ?? null,
          resourceId: e.resourceId ?? null,
        }),
      ),
  };
}

/** Identifiant de corrélation par requête et une ligne de journal à la fin de la réponse. */
export function requestLogging(logger: Logger): RequestHandler {
  return (req, res, next) => {
    const traceId = randomUUID();
    res.locals.traceId = traceId;
    const start = process.hrtime.bigint();
    // Chemin complet relevé à l'arrivée (Express le raccourcit dans les routeurs montés), sans
    // paramètres d'adresse : ceux-ci ne sont jamais journalisés.
    const path = req.path;
    res.on('finish', () => {
      logger.info('request', {
        traceId,
        method: req.method,
        path,
        status: res.statusCode,
        durationMs: Number((process.hrtime.bigint() - start) / 1_000_000n),
      });
    });
    next();
  };
}
