/**
 * Contrats d'échange de l'API (AB06, ADR-030) : validation structurelle et source de l'OpenAPI.
 * Les règles métier restent dans `shared` et ne sont jamais réimplémentées ici.
 */
import { z } from 'zod';

/** Erreur au format RFC 9457 (ADR-038) ; `code` est traduit en français par l'interface. */
export const ProblemSchema = z.object({
  type: z.string(),
  title: z.string(),
  status: z.number().int(),
  code: z.string(),
  detail: z.string().optional(),
  traceId: z.string(),
});

/** Santé publique minimale (AB12) : aucun détail. */
/** Santé publique minimale (AB12) : `unavailable` (503) tant que le stockage n'est pas prêt. */
export const HealthSchema = z.object({ status: z.enum(['ok', 'unavailable']) });

/** Utilisateur courant : identifiant d'objet Entra ID et nom affiché. */
export const MeSchema = z.object({ objectId: z.string(), name: z.string() });

export type Problem = z.infer<typeof ProblemSchema>;
export type Health = z.infer<typeof HealthSchema>;
export type Me = z.infer<typeof MeSchema>;
