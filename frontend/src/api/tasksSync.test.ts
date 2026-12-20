import { describe, expect, it } from 'vitest';
import { type Task, tasksSignature } from '@monptisejour/shared/tasks';
import { moveCategory } from '../taskCategories';
import { ApiError, type ApiClient, type RequestOptions } from './client';
import { applyTask, needsReload, removeTask, taskFailure, tasksApi } from './tasksSync';

const task = (id: string, over: Partial<Task> = {}): Task => ({
  id,
  categoryId: null,
  title: 'Tâche ' + id,
  description: null,
  done: false,
  createdAt: '2026-12-20T10:00:00.000Z',
  updatedAt: '2026-12-20T10:00:00.000Z',
  completedAt: null,
  revision: 1,
  ...over,
});

function fakeClient() {
  const calls: { method: string; path: string; body?: unknown; ifMatch?: number }[] = [];
  const client: ApiClient = {
    async request<T>(method: string, path: string, o: RequestOptions = {}) {
      calls.push({ method, path, body: o.body, ifMatch: o.ifMatch });
      return { data: { task: task('t 1') } as T, version: 1, status: 200 };
    },
    async get<T>(path: string) {
      calls.push({ method: 'GET', path });
      return { data: { tasks: [task('a')] } as T, version: null, status: 200 };
    },
  };
  return { client, calls };
}

describe('tâches sur le serveur (V0.9.3.0)', () => {
  it('lecture, création, fiche avec If-Match, coche, réouverture, suppression', async () => {
    const { client, calls } = fakeClient();
    const api = tasksApi(client);
    expect((await api.list()).map((t) => t.id)).toEqual(['a']);
    await api.create('n1', { title: 'Acheter', description: null, categoryId: 'c' });
    await api.update('t 1', 3, { title: 'B', done: true });
    await api.setDone('t 1', true);
    await api.setDone('t 1', false);
    await api.remove('t 1', 4);
    expect(calls).toEqual([
      { method: 'GET', path: '/tasks' },
      {
        method: 'POST',
        path: '/tasks',
        body: { id: 'n1', title: 'Acheter', description: null, categoryId: 'c' },
        ifMatch: undefined,
      },
      { method: 'PATCH', path: '/tasks/t%201', body: { title: 'B', done: true }, ifMatch: 3 },
      { method: 'POST', path: '/tasks/t%201/complete', body: undefined, ifMatch: undefined },
      { method: 'POST', path: '/tasks/t%201/reopen', body: undefined, ifMatch: undefined },
      { method: 'DELETE', path: '/tasks/t%201', body: undefined, ifMatch: 4 },
    ]);
  });

  it('explique les échecs : nouvelle tentative utile ou refus définitif', () => {
    expect(taskFailure(new Error('x'))).toMatchObject({ retry: true, code: 'NETWORK' });
    expect(taskFailure(new ApiError('network', 0, 'NETWORK')).retry).toBe(true);
    expect(taskFailure(new ApiError('unavailable', 503, 'X')).message).toBe('serveur injoignable.');
    expect(taskFailure(new ApiError('session', 401, 'UNAUTHENTICATED')).message).toBe(
      'session expirée.',
    );
    expect(taskFailure(new ApiError('maintenance', 503, 'MAINTENANCE')).message).toBe(
      'application en maintenance.',
    );
    expect(taskFailure(new ApiError('notFound', 404, 'NOT_FOUND'))).toMatchObject({
      retry: false,
      message: 'cette tâche a été supprimée sur un autre appareil.',
    });
    expect(taskFailure(new ApiError('conflict', 412, 'PRECONDITION_FAILED')).message).toMatch(
      /modifiée sur un autre appareil/,
    );
    expect(taskFailure(new ApiError('conflict', 409, 'CONCURRENT_MODIFICATION')).retry).toBe(true);
    expect(taskFailure(new ApiError('conflict', 409, 'TASKS_DISABLED')).message).toMatch(
      /désactivée/,
    );
    expect(taskFailure(new ApiError('invalid', 400, 'INVALID_TASK')).message).toBe(
      'saisie refusée par le serveur.',
    );
  });
});

describe('état partagé des tâches (T17-b)', () => {
  it('applique une tâche confirmée sans jamais revenir à une révision plus ancienne', () => {
    const list = [task('a'), task('b')];
    const newer = task('a', { done: true, revision: 2 });
    expect(applyTask(list, newer)[0]).toBe(newer);
    expect(applyTask([newer], task('a'))).toEqual([newer]);
    expect(applyTask(list, task('c')).map((t) => t.id)).toEqual(['a', 'b', 'c']);
    expect(removeTask(list, 'a').map((t) => t.id)).toEqual(['b']);
  });

  it('relit seulement si l’empreinte du serveur diffère de celle de la liste', () => {
    const list = [task('a'), task('b')];
    expect(needsReload(list, null)).toBe(false);
    expect(needsReload(list, tasksSignature(list))).toBe(false);
    expect(needsReload(list, tasksSignature([...list, task('c')]))).toBe(true);
    expect(needsReload(list, tasksSignature([task('a', { revision: 2 }), task('b')]))).toBe(true);
  });
});

describe('édition des catégories (rubrique « Gestion des tâches »)', () => {
  const s = {
    enabled: true,
    categories: ['a', 'b', 'c'].map((id) => ({ id, name: id.toUpperCase() })),
  };
  const ids = (x: typeof s) => x.categories.map((c) => c.id).join('');
  it('monte, descend et place avant une autre ; bornes sans effet', () => {
    expect(ids(moveCategory(s, 'b', -1))).toBe('bac');
    expect(ids(moveCategory(s, 'b', 1))).toBe('acb');
    expect(ids(moveCategory(s, 'c', 'a'))).toBe('cab');
    expect(moveCategory(s, 'a', -1)).toBe(s);
    expect(moveCategory(s, 'c', 1)).toBe(s);
    expect(moveCategory(s, 'x', 1)).toBe(s);
    expect(moveCategory(s, 'a', 'inconnue')).toBe(s);
  });
});
