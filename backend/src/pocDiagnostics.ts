/**
 * Diagnostic de stockage du POC Azure (V0.3.2.x, ADR-066), TEMPORAIRE : à supprimer à la fin du
 * POC. Actif seulement si POC_DIAGNOSTICS=true. Vérifie l'accès aux deux comptes de stockage par
 * l'identité managée (écriture, lecture, suppression d'éléments de test), sans aucune donnée
 * métier ; la réponse ne contient que des résultats et des codes d'erreur, jamais de message.
 * Exception assumée : GET (et non POST) pour être lancé depuis le navigateur après connexion.
 */
import { Router } from 'express';
import type { User } from './identity';
import type { Logger } from './logger';

export type ProbeCheck = { name: string; ok: boolean; error?: string };
export type StorageProbe = { run(): Promise<ProbeCheck[]> };

/** Code d'erreur sans message (les messages d'Azure peuvent contenir des adresses). */
export function errorCode(err: unknown): string {
  const e = (err ?? {}) as { code?: unknown; statusCode?: unknown; name?: unknown };
  return String(e.code ?? e.statusCode ?? e.name ?? 'UNKNOWN').slice(0, 80);
}

/** Exécute une étape et en garde le résultat, sans interrompre les suivantes. */
export async function step(name: string, action: () => Promise<unknown>): Promise<ProbeCheck> {
  try {
    await action();
    return { name, ok: true };
  } catch (err) {
    return { name, ok: false, error: errorCode(err) };
  }
}

export function pocRouter(probe: StorageProbe, logger: Logger, now = () => Date.now()) {
  const router = Router();
  router.get('/poc/storage', async (_req, res, next) => {
    try {
      const start = now();
      const checks = await probe.run();
      const ok = checks.every((c) => c.ok);
      logger.trace({
        operation: 'poc.storage',
        result: ok ? 'success' : 'failure',
        traceId: String(res.locals.traceId),
        userObjectId: (res.locals.user as User).objectId,
      });
      res.json({ ok, checks, durationMs: now() - start });
    } catch (err) {
      next(err);
    }
  });
  return router;
}
