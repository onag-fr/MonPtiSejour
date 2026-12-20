import { describe, expect, it } from 'vitest';
import { createChecklist, type ChecklistTemplate } from '@monptisejour/shared/checklist';
import { checklistApi, failureAction, optimistic } from './checklistSync';
import { ApiError, type ApiClient, type RequestOptions } from './client';

const template: ChecklistTemplate = {
  enabled: true,
  categories: [{ id: 'c', name: 'Chambres' }],
  tasks: [
    { id: 'm1', categoryId: 'c', label: 'Changer le linge' },
    { id: 'm2', categoryId: null, label: 'Aérer' },
  ],
};
let n = 0;
const checklist = createChecklist(template, 'r 1', '2026-12-20T08:00:00.000Z', () => `id-${++n}`);

function fakeClient() {
  const calls: { method: string; path: string; body?: unknown }[] = [];
  const client: ApiClient = {
    async request<T>(method: string, path: string, o: RequestOptions = {}) {
      calls.push({ method, path, body: o.body });
      return { data: { checklist, initialized: true } as T, version: null, status: 200 };
    },
    async get<T>(path: string) {
      calls.push({ method: 'GET', path });
      return { data: { initialized: false } as T, version: null, status: 200 };
    },
  };
  return { client, calls };
}

describe('checklists sur le serveur (V0.9.2.0)', () => {
  it('lecture, initialisation et opérations ciblées par tâche', async () => {
    const { client, calls } = fakeClient();
    const api = checklistApi(client);
    expect(await api.get('r 1')).toEqual({ initialized: false });
    expect(await api.initialize('r 1')).toBe(checklist);
    await api.send('r 1', {
      type: 'add',
      task: { id: 'x', label: 'Lit bébé', categoryId: null, section: 'specific' },
    });
    await api.send('r 1', { type: 'update', taskId: 't/1', done: true, beforeTaskId: null });
    await api.send('r 1', { type: 'delete', taskId: 't/1' });
    expect(calls).toEqual([
      { method: 'GET', path: '/reservations/r%201/checklist' },
      { method: 'POST', path: '/reservations/r%201/checklist', body: undefined },
      {
        method: 'POST',
        path: '/reservations/r%201/checklist/tasks',
        body: { id: 'x', label: 'Lit bébé', categoryId: null, section: 'specific' },
      },
      {
        method: 'PATCH',
        path: '/reservations/r%201/checklist/tasks/t%2F1',
        body: { done: true, beforeTaskId: null },
      },
      { method: 'DELETE', path: '/reservations/r%201/checklist/tasks/t%2F1', body: undefined },
    ]);
  });

  it('affichage optimiste : opérations en attente appliquées dans l’ordre, refus ignorés', () => {
    const [linge, aerer] = checklist.tasks;
    const shown = optimistic(
      checklist,
      [
        { type: 'update', taskId: linge.id, done: true },
        { type: 'update', taskId: 'absente', done: true },
        { type: 'delete', taskId: aerer.id },
      ],
      '2026-12-20T09:00:00.000Z',
    );
    expect(shown.tasks.map((t) => [t.label, t.done])).toEqual([['Changer le linge', true]]);
    expect(optimistic(checklist, [], 'x')).toBe(checklist);
  });

  it('échecs : nouvel essai (réseau, session, maintenance) ou annulation expliquée', () => {
    const err = (status: number, code: string, kind: ApiError['kind']) =>
      new ApiError(kind, status, code);
    expect(failureAction(new Error('x')).action).toBe('retry');
    expect(failureAction(err(0, 'NETWORK', 'network'))).toEqual({
      action: 'retry',
      message: 'Modifications non enregistrées : serveur injoignable.',
    });
    expect(failureAction(err(503, 'SERVICE_UNAVAILABLE', 'unavailable')).action).toBe('retry');
    expect(failureAction(err(401, 'UNAUTHENTICATED', 'session')).message).toMatch(/session/);
    expect(failureAction(err(503, 'MAINTENANCE', 'maintenance')).message).toMatch(/maintenance/);
    expect(failureAction(err(404, 'TASK_NOT_FOUND', 'notFound'))).toEqual({
      action: 'drop',
      message: 'Cette tâche a été supprimée sur un autre appareil.',
    });
    expect(failureAction(err(409, 'STAY_ENDED', 'conflict')).message).toMatch(/Séjour terminé/);
    expect(failureAction(err(400, 'INVALID_TASK', 'invalid'))).toEqual({
      action: 'drop',
      message: 'Modification refusée par le serveur : elle a été annulée.',
    });
  });
});
