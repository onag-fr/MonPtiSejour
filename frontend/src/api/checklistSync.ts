/**
 * Checklists de préparation sur le serveur (V0.9.2.0, ANALYSE_0.9.2.0.md) : lecture sans création,
 * initialisation idempotente, opérations ciblées par tâche (sans If-Match, fusionnées par le
 * serveur, ADR-070). L'affichage est optimiste : état du serveur, puis opérations en attente
 * appliquées dans l'ordre par la même fonction pure que le serveur (`applyOperation` de `shared`).
 * Rien n'est écrit dans le stockage du navigateur (V0.4.6.0, AUD-06).
 */
import {
  applyOperation,
  type ChecklistOperation,
  type ReservationChecklist,
} from '@monptisejour/shared/checklist';
import { ApiError, type ApiClient } from './client';

export type ChecklistView =
  | { initialized: false }
  | { initialized: true; checklist: ReservationChecklist };

export type ChecklistApi = {
  get(reservationId: string): Promise<ChecklistView>;
  initialize(reservationId: string): Promise<ReservationChecklist>;
  send(reservationId: string, op: ChecklistOperation): Promise<ReservationChecklist>;
};

const enc = encodeURIComponent;

export function checklistApi(client: ApiClient): ChecklistApi {
  const path = (id: string) => `/reservations/${enc(id)}/checklist`;
  const result = async (p: Promise<{ data: { checklist: ReservationChecklist } }>) =>
    (await p).data.checklist;
  return {
    async get(id) {
      return (await client.get<ChecklistView>(path(id))).data;
    },
    initialize: (id) => result(client.request('POST', path(id))),
    send(id, op) {
      if (op.type === 'add')
        return result(client.request('POST', `${path(id)}/tasks`, { body: op.task }));
      if (op.type === 'delete')
        return result(client.request('DELETE', `${path(id)}/tasks/${enc(op.taskId)}`));
      const { type: _type, taskId, ...changes } = op;
      return result(client.request('PATCH', `${path(id)}/tasks/${enc(taskId)}`, { body: changes }));
    },
  };
}

/** État affiché : état du serveur puis opérations en attente (une opération refusée est ignorée). */
export function optimistic(
  server: ReservationChecklist,
  pending: readonly ChecklistOperation[],
  now: string,
): ReservationChecklist {
  return pending.reduce((c, op) => {
    const r = applyOperation(c, op, now);
    return r.ok ? r.checklist : c;
  }, server);
}

/**
 * Suite à donner à l'échec d'une opération : `retry` (réseau, serveur indisponible, session,
 * maintenance : l'opération est conservée et renvoyée), `drop` (refus définitif : opération
 * retirée, état du serveur relu, cause expliquée).
 */
export function failureAction(err: unknown): { action: 'retry' | 'drop'; message: string } {
  if (!(err instanceof ApiError))
    return { action: 'retry', message: 'Modifications non enregistrées : serveur injoignable.' };
  switch (err.kind) {
    case 'network':
    case 'unavailable':
      return { action: 'retry', message: 'Modifications non enregistrées : serveur injoignable.' };
    case 'session':
      return { action: 'retry', message: 'Modifications non enregistrées : session expirée.' };
    case 'maintenance':
      return {
        action: 'retry',
        message: 'Modifications non enregistrées : application en maintenance.',
      };
  }
  const messages: Record<string, string> = {
    TASK_NOT_FOUND: 'Cette tâche a été supprimée sur un autre appareil.',
    STAY_ENDED: 'Séjour terminé : la checklist ne peut plus être modifiée.',
    CHECKLIST_DISABLED: 'La préparation de l’hébergement a été désactivée dans les paramètres.',
    LIMIT_REACHED: 'Nombre maximal de tâches atteint (100).',
    NOT_FOUND: 'Cette réservation a été supprimée.',
  };
  return {
    action: 'drop',
    message: messages[err.code] ?? 'Modification refusée par le serveur : elle a été annulée.',
  };
}
