/**
 * État de la connexion au serveur (V0.4.1.0, décisions D4 à D6) : fonctions pures de décision,
 * testées sans navigateur ; le crochet `useServerStatus` les applique.
 */
import type { TasksSignature } from '@monptisejour/shared/tasks';
import type { Versions } from '../repositories/dataSource';
import { ApiError } from './client';

export type ServerProblem = 'session' | 'forbidden' | 'maintenance' | 'unreachable' | null;

export type ServerState = {
  /**
   * Utilisateur connecté (nom affiché), null avant la première réponse ; `signOut` : déconnexion
   * possible (session Easy Auth, V0.9.1.0).
   */
  user: { objectId: string; name: string; signOut: boolean } | null;
  problem: ServerProblem;
  /** Motif de la maintenance (`restore`), si active. */
  maintenanceReason: string | null;
  /** Versions de la configuration et du planning lues au dernier contrôle (V0.4.3.0). */
  versions: Versions | null;
  /** Date et heure de l'hébergement selon le serveur (démonstration, V0.4.6.1). */
  propertyClock: { date: string; time: string } | null;
  /**
   * Empreinte des tâches lue au dernier contrôle (V0.9.3.0, T17-c) ; null : inconnue ou gestion
   * désactivée. Sert à relire les tâches seulement après une modification faite ailleurs.
   */
  tasksSignature: TasksSignature | null;
};

export const INITIAL_STATE: ServerState = {
  user: null,
  problem: null,
  maintenanceReason: null,
  versions: null,
  propertyClock: null,
  tasksSignature: null,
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
 * Configuration ou planning (V0.4.3.0, D3).
 */
export function remoteChange(
  previous: Versions | null,
  next: Versions | null,
  unsaved: boolean,
): RemoteChange {
  if (
    previous === null ||
    next === null ||
    (previous.config === next.config && previous.planning === next.planning)
  )
    return 'none';
  return unsaved ? 'stale' : 'refresh';
}
