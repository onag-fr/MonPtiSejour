/**
 * État de la connexion au serveur (V0.4.1.0, décisions D4 à D6) : fonctions pures de décision,
 * testées sans navigateur ; le crochet `useServerStatus` les applique.
 */
import { ApiError } from './client';

export type ServerProblem = 'session' | 'forbidden' | 'maintenance' | 'unreachable' | null;

export type ServerState = {
  /** Utilisateur connecté (nom affiché), null avant la première réponse. */
  user: { objectId: string; name: string } | null;
  problem: ServerProblem;
  /** Motif de la maintenance (`restore`), si active. */
  maintenanceReason: string | null;
  /** Version de la configuration lue au dernier contrôle. */
  configVersion: number | null;
};

export const INITIAL_STATE: ServerState = {
  user: null,
  problem: null,
  maintenanceReason: null,
  configVersion: null,
};

/** Intervalles de vérification (D5, D6). */
export const NORMAL_DELAY_MS = 60_000;
export const PROBLEM_DELAY_MS = 30_000;

/** Problème à afficher pour une erreur de contrôle. */
export function problemOf(err: unknown): ServerProblem {
  if (!(err instanceof ApiError)) return 'unreachable';
  if (err.kind === 'session') return 'session';
  if (err.kind === 'forbidden') return 'forbidden';
  if (err.kind === 'maintenance') return 'maintenance';
  return 'unreachable';
}

/** Délai avant le prochain contrôle : plus court tant qu'un problème est affiché. */
export const nextDelay = (s: Pick<ServerState, 'problem'>) =>
  s.problem ? PROBLEM_DELAY_MS : NORMAL_DELAY_MS;

export type RemoteChange = 'none' | 'refresh' | 'stale';

/**
 * Réaction à un changement fait ailleurs (autre propriétaire, autre onglet, D5) : aucune au
 * premier contrôle ou sans changement ; mise à jour sans saisie en cours ; bandeau sinon.
 */
export function remoteChange(
  previous: number | null,
  next: number | null,
  unsaved: boolean,
): RemoteChange {
  if (previous === null || next === null || previous === next) return 'none';
  return unsaved ? 'stale' : 'refresh';
}
