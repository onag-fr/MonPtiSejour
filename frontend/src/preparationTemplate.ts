/**
 * Édition de la checklist par défaut (V0.9.2.0, rubrique « Préparation de l'hébergement ») :
 * fonctions pures sur le brouillon des paramètres, enregistré ensuite par « Enregistrer » (P4).
 * L'ordre des tableaux fait foi ; les checklists déjà créées ne sont jamais concernées.
 */
import type { ChecklistTemplate, TemplateTask } from '@monptisejour/shared/checklist';

type T = ChecklistTemplate;
const clone = (t: T): T => structuredClone(t);

export function addCategory(t: T, id: string, name: string): T {
  const next = clone(t);
  next.categories.push({ id, name: name.trim() });
  return next;
}

export function addTask(t: T, id: string, categoryId: string | null, label: string): T {
  const next = clone(t);
  next.tasks.push({ id, categoryId, label: label.trim() });
  return next;
}

/** Renomme une catégorie ou une tâche (identifiant unique dans le modèle). */
export function rename(t: T, id: string, text: string): T {
  const next = clone(t);
  const category = next.categories.find((c) => c.id === id);
  if (category) category.name = text.trim();
  const task = next.tasks.find((x) => x.id === id);
  if (task) task.label = text.trim();
  return next;
}

export function removeTask(t: T, id: string): T {
  const next = clone(t);
  next.tasks = next.tasks.filter((x) => x.id !== id);
  return next;
}

/**
 * Suppression d'une catégorie (section 4) : tâches conservées sans catégorie, ou supprimées avec
 * elle.
 */
export function removeCategory(t: T, id: string, keepTasks: boolean): T {
  const next = clone(t);
  next.categories = next.categories.filter((c) => c.id !== id);
  next.tasks = keepTasks
    ? next.tasks.map((x) => (x.categoryId === id ? { ...x, categoryId: null } : x))
    : next.tasks.filter((x) => x.categoryId !== id);
  return next;
}

/** Monte ou descend une catégorie. */
export function moveCategory(t: T, id: string, dir: -1 | 1): T {
  const next = clone(t);
  const i = next.categories.findIndex((c) => c.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= next.categories.length) return t;
  [next.categories[i], next.categories[j]] = [next.categories[j], next.categories[i]];
  return next;
}

/** Place une catégorie avant une autre (glisser-déposer). */
export function dropCategory(t: T, id: string, beforeId: string): T {
  if (id === beforeId) return t;
  const next = clone(t);
  const moved = next.categories.find((c) => c.id === id);
  if (!moved || !next.categories.some((c) => c.id === beforeId)) return t;
  next.categories = next.categories.filter((c) => c.id !== id);
  next.categories.splice(
    next.categories.findIndex((c) => c.id === beforeId),
    0,
    moved,
  );
  return next;
}

/** Monte ou descend une tâche parmi celles de sa catégorie. */
export function moveTask(t: T, id: string, dir: -1 | 1): T {
  const task = t.tasks.find((x) => x.id === id);
  if (!task) return t;
  const peers = t.tasks.filter((x) => x.categoryId === task.categoryId);
  const other = peers[peers.indexOf(task) + dir];
  if (!other) return t;
  const next = clone(t);
  const a = next.tasks.findIndex((x) => x.id === id);
  const b = next.tasks.findIndex((x) => x.id === other.id);
  [next.tasks[a], next.tasks[b]] = [next.tasks[b], next.tasks[a]];
  return next;
}

/**
 * Déplace une tâche (glisser-déposer ou menu) : avant une autre tâche, dont elle prend la
 * catégorie, ou à la fin d'une catégorie (null : sans catégorie).
 */
export function dropTask(
  t: T,
  id: string,
  target: { beforeTaskId: string } | { categoryId: string | null },
): T {
  const task = t.tasks.find((x) => x.id === id);
  if (!task || ('beforeTaskId' in target && target.beforeTaskId === id)) return t;
  const next = clone(t);
  const moved: TemplateTask = { ...task };
  next.tasks = next.tasks.filter((x) => x.id !== id);
  if ('beforeTaskId' in target) {
    const at = next.tasks.findIndex((x) => x.id === target.beforeTaskId);
    if (at < 0) return t;
    moved.categoryId = next.tasks[at].categoryId;
    next.tasks.splice(at, 0, moved);
  } else {
    moved.categoryId = target.categoryId;
    next.tasks.push(moved);
  }
  return next;
}
