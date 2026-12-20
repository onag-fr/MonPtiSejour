/**
 * Édition des catégories de la gestion des tâches (V0.9.3.0, rubrique « Gestion des tâches ») :
 * fonctions pures sur le brouillon des paramètres, enregistré ensuite par « Enregistrer » (T2).
 */
import type { TaskSettings } from '@monptisejour/shared/tasks';

/** Place une catégorie avant une autre (glisser-déposer) ou la décale d'un rang (menu). */
export function moveCategory(s: TaskSettings, id: string, target: string | -1 | 1): TaskSettings {
  const list = [...s.categories];
  const from = list.findIndex((c) => c.id === id);
  if (from < 0) return s;
  const [moved] = list.splice(from, 1);
  const to = typeof target === 'number' ? from + target : list.findIndex((c) => c.id === target);
  if (to < 0 || to > list.length) return s;
  list.splice(to, 0, moved);
  return { ...s, categories: list };
}
