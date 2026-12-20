/**
 * Tâches de l'hébergement sur le serveur (V0.9.3.0, ANALYSE_0.9.3.0.md, ADR-071) : lecture,
 * création avec l'identifiant du client (une nouvelle tentative ne crée pas de doublon), fiche et
 * suppression avec la révision lue (If-Match), coche et réouverture idempotentes sans If-Match.
 * Chaque réponse porte la tâche confirmée par le serveur ; rien n'est écrit dans le stockage du
 * navigateur (V0.4.6.0, AUD-06).
 */
import {
  sameSignature,
  type Task,
  type TaskInput,
  tasksSignature,
  type TasksSignature,
} from '@monptisejour/shared/tasks';
import { ApiError, type ApiClient } from './client';

export type TaskChanges = Partial<TaskInput> & { done?: boolean };

export type TasksApi = {
  list(): Promise<Task[]>;
  create(id: string, input: TaskInput): Promise<Task>;
  update(id: string, revision: number, changes: TaskChanges): Promise<Task>;
  setDone(id: string, done: boolean): Promise<Task>;
  remove(id: string, revision: number): Promise<void>;
};

const enc = encodeURIComponent;

export function tasksApi(client: ApiClient): TasksApi {
  const task = async (p: Promise<{ data: { task: Task } }>) => (await p).data.task;
  return {
    async list() {
      return (await client.get<{ tasks: Task[] }>('/tasks')).data.tasks;
    },
    create: (id, input) => task(client.request('POST', '/tasks', { body: { id, ...input } })),
    update: (id, revision, changes) =>
      task(client.request('PATCH', `/tasks/${enc(id)}`, { body: changes, ifMatch: revision })),
    setDone: (id, done) =>
      task(client.request('POST', `/tasks/${enc(id)}/${done ? 'complete' : 'reopen'}`)),
    async remove(id, revision) {
      await client.request('DELETE', `/tasks/${enc(id)}`, { ifMatch: revision });
    },
  };
}

/**
 * Explication d'un échec, sans donnée technique : `retry` vrai si une nouvelle tentative a un
 * sens (réseau, serveur indisponible, session, maintenance) ; `code` : code du serveur.
 */
export function taskFailure(err: unknown): { retry: boolean; message: string; code: string } {
  if (!(err instanceof ApiError))
    return { retry: true, message: 'serveur injoignable.', code: 'NETWORK' };
  switch (err.kind) {
    case 'network':
    case 'unavailable':
      return { retry: true, message: 'serveur injoignable.', code: err.code };
    case 'session':
      return { retry: true, message: 'session expirée.', code: err.code };
    case 'maintenance':
      return { retry: true, message: 'application en maintenance.', code: err.code };
  }
  const messages: Record<string, string> = {
    NOT_FOUND: 'cette tâche a été supprimée sur un autre appareil.',
    TASKS_DISABLED: 'la gestion des tâches a été désactivée dans les paramètres.',
    UNKNOWN_CATEGORY: 'cette catégorie a été supprimée entre-temps ; choisissez-en une autre.',
    PRECONDITION_FAILED:
      'cette tâche a été modifiée sur un autre appareil pendant votre saisie. Votre saisie est conservée.',
    LIMIT_REACHED: 'nombre maximal de tâches atteint (1 000).',
    CONCURRENT_MODIFICATION: 'modification simultanée sur un autre appareil ; réessayez.',
  };
  return {
    retry: err.code === 'CONCURRENT_MODIFICATION',
    message: messages[err.code] ?? 'saisie refusée par le serveur.',
    code: err.code,
  };
}

// --- État partagé des tâches (T17-b) : fonctions pures appliquées par TasksContext.

/** Tâche confirmée appliquée à la liste ; une réponse plus ancienne n'écrase jamais la tâche. */
export function applyTask(list: Task[], task: Task): Task[] {
  const current = list.find((t) => t.id === task.id);
  if (!current) return [...list, task];
  if (task.revision < current.revision) return list;
  return list.map((t) => (t.id === task.id ? task : t));
}
export const removeTask = (list: Task[], id: string) => list.filter((t) => t.id !== id);
/** Relecture nécessaire : empreinte du serveur différente de celle de la liste affichée. */
export function needsReload(list: Task[], signature: TasksSignature | null): boolean {
  return !!signature && !sameSignature(signature, tasksSignature(list));
}
