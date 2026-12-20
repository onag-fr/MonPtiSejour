import { describe, expect, it } from 'vitest';
import type { ChecklistTemplate } from '@monptisejour/shared/checklist';
import {
  addCategory,
  addTask,
  dropCategory,
  dropTask,
  moveCategory,
  moveTask,
  removeCategory,
  removeTask,
  rename,
} from './preparationTemplate';

const base = (): ChecklistTemplate => ({
  enabled: true,
  categories: [
    { id: 'a', name: 'Salle de bain' },
    { id: 'b', name: 'Chambres' },
  ],
  tasks: [
    { id: '1', categoryId: 'a', label: 'Lavabo' },
    { id: '2', categoryId: 'a', label: 'Douche' },
    { id: '3', categoryId: 'b', label: 'Draps' },
    { id: '4', categoryId: null, label: 'Aérer' },
  ],
});
const labels = (t: ChecklistTemplate) => t.tasks.map((x) => `${x.categoryId ?? '-'}:${x.label}`);

describe('édition de la checklist par défaut', () => {
  it('ajoute, renomme et supprime sans modifier le brouillon reçu', () => {
    const t = base();
    const added = addTask(addCategory(t, 'c', ' Cuisine '), '5', 'c', ' Évier ');
    expect(added.categories.at(-1)).toEqual({ id: 'c', name: 'Cuisine' });
    expect(added.tasks.at(-1)).toEqual({ id: '5', categoryId: 'c', label: 'Évier' });
    expect(t).toEqual(base());
    const renamed = rename(rename(t, 'a', ' Salle de bain et WC '), '1', 'Nettoyer le lavabo');
    expect(renamed.categories[0].name).toBe('Salle de bain et WC');
    expect(renamed.tasks[0].label).toBe('Nettoyer le lavabo');
    expect(labels(removeTask(t, '2'))).toEqual(['a:Lavabo', 'b:Draps', '-:Aérer']);
  });

  it('supprime une catégorie en conservant ou en supprimant ses tâches', () => {
    expect(labels(removeCategory(base(), 'a', true))).toEqual([
      '-:Lavabo',
      '-:Douche',
      'b:Draps',
      '-:Aérer',
    ]);
    const without = removeCategory(base(), 'a', false);
    expect(without.categories.map((c) => c.id)).toEqual(['b']);
    expect(labels(without)).toEqual(['b:Draps', '-:Aérer']);
  });

  it('réordonne les catégories (menu et glisser-déposer)', () => {
    expect(moveCategory(base(), 'b', -1).categories.map((c) => c.id)).toEqual(['b', 'a']);
    expect(moveCategory(base(), 'a', -1)).toEqual(base());
    expect(moveCategory(base(), 'zzz', 1)).toEqual(base());
    expect(dropCategory(base(), 'b', 'a').categories.map((c) => c.id)).toEqual(['b', 'a']);
    expect(dropCategory(base(), 'a', 'a')).toEqual(base());
    expect(dropCategory(base(), 'a', 'zzz')).toEqual(base());
  });

  it('réordonne les tâches dans leur catégorie', () => {
    expect(labels(moveTask(base(), '2', -1)).slice(0, 2)).toEqual(['a:Douche', 'a:Lavabo']);
    expect(moveTask(base(), '1', -1)).toEqual(base());
    expect(moveTask(base(), '3', 1)).toEqual(base());
    expect(moveTask(base(), 'zzz', 1)).toEqual(base());
  });

  it('déplace une tâche avant une autre ou à la fin d’une catégorie', () => {
    expect(labels(dropTask(base(), '4', { beforeTaskId: '2' }))).toEqual([
      'a:Lavabo',
      'a:Aérer',
      'a:Douche',
      'b:Draps',
    ]);
    expect(labels(dropTask(base(), '1', { categoryId: 'b' }))).toEqual([
      'a:Douche',
      'b:Draps',
      '-:Aérer',
      'b:Lavabo',
    ]);
    expect(labels(dropTask(base(), '3', { categoryId: null })).at(-1)).toBe('-:Draps');
    expect(dropTask(base(), '1', { beforeTaskId: '1' })).toEqual(base());
    expect(dropTask(base(), '1', { beforeTaskId: 'zzz' })).toEqual(base());
    expect(dropTask(base(), 'zzz', { categoryId: null })).toEqual(base());
  });
});
