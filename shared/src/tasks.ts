/**
 * Gestion des tâches de l'hébergement (V0.9.3.0, docs/analysis/ANALYSE_0.9.3.0.md) : actions
 * ponctuelles (achats, réparations, travaux, démarches), sans lien avec les réservations et
 * indépendantes de la préparation de l'hébergement (données, catégories et règles propres).
 * Fonctions pures communes au serveur et à l'interface : validation, normalisation des catégories
 * supprimées (arbitrage T3), recherche sans accents, filtres, tri (T9), groupes, compteurs et
 * badge du menu (T17), empreinte (T17-c) et opérations (T4). Deux états seulement : à réaliser et
 * terminée ; ni priorité, ni échéance, ni retard (exigence du propriétaire).
 */
import { LIMITS } from './limits';

export type TaskCategory = { id: string; name: string };
export type TaskSettings = {
  /** Désactivée par défaut (T6) : menu, badge et synthèse masqués, données conservées. */
  enabled: boolean;
  /** Ordre du tableau = ordre d'affichage ; ni couleur ni icône. */
  categories: TaskCategory[];
};
export type Task = {
  /** Identifiant créé par le client (nouvelle tentative sans doublon). */
  id: string;
  /** null : « Sans catégorie » ; une catégorie supprimée vaut aussi « Sans catégorie » (T3). */
  categoryId: string | null;
  title: string;
  description: string | null;
  done: boolean;
  /** Dates ISO posées par le serveur ; `completedAt` non null si et seulement si `done`. */
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  /** Incrémentée à chaque écriture ; exposée dans l'ETag (If-Match de la fiche, T4). */
  revision: number;
};
/** Champs saisis dans la fiche. */
export type TaskInput = { title: string; description: string | null; categoryId: string | null };
export type TaskFilter = 'open' | 'done' | 'all';
/** Contexte de la liste : état, recherche, catégorie (`all`, `none` ou un identifiant). */
export type TaskView = { filter: TaskFilter; query: string; category: string };
export type TaskGroup = { key: string; categoryId: string | null; name: string; tasks: Task[] };
/** Empreinte des tâches (T17-c) : repère toute modification faite ailleurs. */
export type TasksSignature = { open: number; total: number; hash: string };

export const EMPTY_TASK_SETTINGS: TaskSettings = { enabled: false, categories: [] };
export const DEFAULT_TASK_VIEW: TaskView = { filter: 'open', query: '', category: 'all' };
export const NO_CATEGORY = 'Sans catégorie';
/** Clé du groupe et du filtre « Sans catégorie ». */
export const NO_CATEGORY_KEY = 'none';
/** Tâches les plus récentes montrées par le tableau de bord. */
export const HOME_TASKS = 3;

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const validId = (v: unknown): v is string =>
  typeof v === 'string' && v.length > 0 && v.length <= LIMITS.id;
const validDateTime = (v: unknown): v is string =>
  typeof v === 'string' && v.length <= 40 && !Number.isNaN(Date.parse(v));

/** Intitulé ou nom de catégorie : non blanc, 150 caractères au plus. */
export const validTaskTitle = (v: unknown): v is string =>
  typeof v === 'string' && !!v.trim() && v.length <= LIMITS.taskTitle;
/** Description : absente (null) ou texte non blanc de 5 000 caractères au plus. */
export const validTaskDescription = (v: unknown): v is string | null =>
  v === null || (typeof v === 'string' && !!v.trim() && v.length <= LIMITS.taskDescription);

/** Erreurs des paramètres (activation, catégories) ; liste vide si valides. */
export function taskSettingsErrors(s: unknown): string[] {
  const what = 'Gestion des tâches';
  if (!isObject(s)) return [`${what} : paramètres absents`];
  const errors: string[] = [];
  if (typeof s.enabled !== 'boolean') errors.push(`${what} : activation invalide`);
  if (!Array.isArray(s.categories)) return [...errors, `${what} : catégories absentes`];
  if (s.categories.length > LIMITS.taskCategories)
    return [
      ...errors,
      `${what} : ${s.categories.length} catégories (${LIMITS.taskCategories} au plus)`,
    ];
  if (!s.categories.every((c) => isObject(c) && validId(c.id) && validTaskTitle(c.name)))
    errors.push(`${what} : catégorie invalide`);
  else if (new Set(s.categories.map((c: TaskCategory) => c.id)).size !== s.categories.length)
    errors.push(`${what} : catégorie en double`);
  return errors;
}
export const validTaskSettings = (s: unknown): s is TaskSettings => !taskSettingsErrors(s).length;
/** Paramètres réduits à leurs champs connus (champs inconnus supprimés, AUD-01). */
export function pickTaskSettings(s: TaskSettings): TaskSettings {
  return { enabled: s.enabled, categories: s.categories.map((c) => ({ id: c.id, name: c.name })) };
}

/** Erreurs d'une tâche enregistrée ; liste vide si valide. */
export function taskErrors(t: unknown): string[] {
  if (!isObject(t)) return ['tâche invalide'];
  const errors: string[] = [];
  if (!validId(t.id)) errors.push('identifiant invalide');
  if (!(t.categoryId === null || validId(t.categoryId))) errors.push('catégorie invalide');
  if (!validTaskTitle(t.title)) errors.push('intitulé invalide');
  if (!validTaskDescription(t.description)) errors.push('description invalide');
  if (typeof t.done !== 'boolean') errors.push('état invalide');
  if (!validDateTime(t.createdAt) || !validDateTime(t.updatedAt)) errors.push('dates invalides');
  if (!(t.completedAt === null || validDateTime(t.completedAt)))
    errors.push('date de réalisation invalide');
  else if (typeof t.done === 'boolean' && t.done !== (t.completedAt !== null))
    errors.push('état et date de réalisation incohérents');
  if (!Number.isInteger(t.revision) || (t.revision as number) < 1) errors.push('révision invalide');
  return errors;
}
/** Tâche réduite à ses champs connus. */
export function pickTask(t: Task): Task {
  return {
    id: t.id,
    categoryId: t.categoryId,
    title: t.title,
    description: t.description,
    done: t.done,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
    completedAt: t.completedAt,
    revision: t.revision,
  };
}

/** Catégorie effective : une référence inconnue (catégorie supprimée) vaut « Sans catégorie ». */
export function categoryOf(t: Pick<Task, 'categoryId'>, s: TaskSettings): string | null {
  return t.categoryId !== null && s.categories.some((c) => c.id === t.categoryId)
    ? t.categoryId
    : null;
}
/** Tâche dont la catégorie supprimée est ramenée à « Sans catégorie » (sauvegardes, écritures). */
export function normalizeTask(t: Task, s: TaskSettings): Task {
  const categoryId = categoryOf(t, s);
  return categoryId === t.categoryId ? t : { ...t, categoryId };
}

/** Texte comparable : minuscules, sans accents, espaces réduits. */
export function searchable(text: string | null): string {
  return (text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}
/** Recherche sur l'intitulé et la description, insensible à la casse et aux accents. */
export function matchesQuery(t: Task, query: string): boolean {
  const q = searchable(query);
  return !q || searchable(t.title + ' ' + (t.description ?? '')).includes(q);
}
export function matchesFilter(t: Pick<Task, 'done'>, filter: TaskFilter): boolean {
  return filter === 'all' || (filter === 'open' ? !t.done : t.done);
}
export function matchesCategory(t: Task, category: string, s: TaskSettings): boolean {
  if (category === 'all') return true;
  const c = categoryOf(t, s);
  return category === NO_CATEGORY_KEY ? c === null : c === category;
}
/** Filtres combinés (état, recherche, catégorie). */
export function filterTasks(tasks: Task[], view: TaskView, s: TaskSettings): Task[] {
  return tasks.filter(
    (t) =>
      matchesFilter(t, view.filter) &&
      matchesQuery(t, view.query) &&
      matchesCategory(t, view.category, s),
  );
}
/** Contexte par défaut (aucune recherche, toutes les catégories). */
export const isDefaultSearch = (v: TaskView) => !searchable(v.query) && v.category === 'all';

/**
 * Tri (T9) : à réaliser avant terminées ; à réaliser de la plus récente à la plus ancienne
 * (création) ; terminées par réalisation décroissante ; à égalité, identifiant (tri stable).
 */
export function compareTasks(a: Task, b: Task): number {
  if (a.done !== b.done) return a.done ? 1 : -1;
  const byDate = a.done
    ? (b.completedAt ?? '').localeCompare(a.completedAt ?? '')
    : b.createdAt.localeCompare(a.createdAt);
  return byDate || a.id.localeCompare(b.id);
}
/** Groupes d'affichage : catégories dans l'ordre configuré, « Sans catégorie » en dernier. */
export function taskGroups(tasks: Task[], s: TaskSettings): TaskGroup[] {
  const groups: TaskGroup[] = [
    ...s.categories.map((c) => ({
      key: c.id,
      categoryId: c.id,
      name: c.name,
      tasks: [] as Task[],
    })),
    { key: NO_CATEGORY_KEY, categoryId: null, name: NO_CATEGORY, tasks: [] },
  ];
  const byKey = new Map(groups.map((g) => [g.key, g]));
  for (const t of tasks) byKey.get(categoryOf(t, s) ?? NO_CATEGORY_KEY)?.tasks.push(t);
  return groups
    .filter((g) => g.tasks.length)
    .map((g) => ({ ...g, tasks: g.tasks.sort(compareTasks) }));
}

/** Compteurs globaux, indépendants des filtres (page, tableau de bord, badge du menu). */
export function taskCounts(tasks: Pick<Task, 'done'>[]): { open: number; done: number } {
  const open = tasks.filter((t) => !t.done).length;
  return { open, done: tasks.length - open };
}
/** Tâches à réaliser les plus récemment créées (tableau de bord). */
export function latestOpen(tasks: Task[], count = HOME_TASKS): Task[] {
  return tasks
    .filter((t) => !t.done)
    .sort(compareTasks)
    .slice(0, count);
}
/** Texte du badge du menu (T17) : rien à zéro, nombre exact jusqu'à 99, « 99+ » au-delà. */
export function badgeText(open: number): string | null {
  return open <= 0 ? null : open > 99 ? '99+' : String(open);
}
/** Libellé accessible du nombre de tâches à réaliser (nombre réel). */
export const openLabel = (open: number) => `${open} ${open > 1 ? 'tâches' : 'tâche'} à réaliser`;

/**
 * Empreinte (T17-c, ANALYSE_0.9.3.0.md section 25.7) : nombre à réaliser, nombre total et
 * condensé FNV-1a 32 bits des triplets « identifiant, révision, date de modification » triés.
 * Toute création, modification, coche, réouverture, suppression ou restauration la change ;
 * calculée de la même façon par le serveur et par l'interface. Rien n'est stocké.
 */
export function tasksSignature(
  tasks: Pick<Task, 'id' | 'revision' | 'updatedAt' | 'done'>[],
): TasksSignature {
  const lines = tasks.map((t) => `${t.id}|${t.revision}|${t.updatedAt}`).sort();
  let hash = 0x811c9dc5;
  for (const line of lines)
    for (let i = 0; i <= line.length; i++) {
      hash ^= i < line.length ? line.charCodeAt(i) : 10;
      hash = Math.imul(hash, 0x01000193) >>> 0;
    }
  return {
    open: tasks.filter((t) => !t.done).length,
    total: tasks.length,
    hash: hash.toString(16).padStart(8, '0'),
  };
}
export const sameSignature = (a: TasksSignature, b: TasksSignature) =>
  a.open === b.open && a.total === b.total && a.hash === b.hash;

/**
 * Liens de la description (T11) : adresses HTTP(S) valides, sans doublon, dix au plus ; le texte
 * n'est jamais interprété comme du HTML.
 */
export function descriptionLinks(text: string | null): string[] {
  const found = (text ?? '').match(/https?:\/\/[^\s<>"']+/gi) ?? [];
  const links: string[] = [];
  for (const raw of found) {
    const candidate = raw.replace(/[.,;:!?)\]]+$/, '');
    try {
      const url = new URL(candidate);
      if ((url.protocol === 'http:' || url.protocol === 'https:') && !links.includes(url.href))
        links.push(url.href);
    } catch {
      // Adresse invalide : ignorée.
    }
    if (links.length >= 10) break;
  }
  return links;
}

/** Champs de la fiche nettoyés : intitulé sans espaces autour, description vide → null. */
export function cleanInput(input: TaskInput): TaskInput {
  const description = input.description?.trim() ?? '';
  return {
    title: input.title.trim(),
    description: description ? description : null,
    categoryId: input.categoryId,
  };
}
/** Motif de refus d'une saisie (après nettoyage) ; null si valide. */
export function inputError(
  input: TaskInput,
  s: TaskSettings,
): 'title' | 'description' | 'category' | null {
  if (!validTaskTitle(input.title)) return 'title';
  if (!validTaskDescription(input.description)) return 'description';
  if (input.categoryId !== null && !s.categories.some((c) => c.id === input.categoryId))
    return 'category';
  return null;
}

/** Nouvelle tâche à réaliser (dates posées par le serveur). */
export function newTask(id: string, input: TaskInput, now: string): Task {
  const c = cleanInput(input);
  return {
    id,
    categoryId: c.categoryId,
    title: c.title,
    description: c.description,
    done: false,
    createdAt: now,
    updatedAt: now,
    completedAt: null,
    revision: 1,
  };
}
/** Même contenu saisi (création renvoyée après une coupure : aucun doublon). */
export function sameInput(t: Task, input: TaskInput): boolean {
  const c = cleanInput(input);
  return t.title === c.title && t.description === c.description && t.categoryId === c.categoryId;
}
/** Modification de la fiche (T12 : l'état suit « Enregistrer ») ; champs absents inchangés. */
export function editTask(
  t: Task,
  changes: Partial<TaskInput> & { done?: boolean },
  now: string,
): Task {
  const merged = cleanInput({
    title: changes.title ?? t.title,
    description: changes.description !== undefined ? changes.description : t.description,
    categoryId: changes.categoryId !== undefined ? changes.categoryId : t.categoryId,
  });
  const done = changes.done ?? t.done;
  return {
    ...t,
    ...merged,
    done,
    completedAt: done ? (t.done ? t.completedAt : now) : null,
    updatedAt: now,
    revision: t.revision + 1,
  };
}
/**
 * Coche ou réouverture (T4 : sans If-Match, idempotentes) : déjà dans l'état demandé → tâche
 * inchangée (la date de réalisation d'origine est conservée).
 */
export function setDone(t: Task, done: boolean, now: string): { task: Task; changed: boolean } {
  if (t.done === done) return { task: t, changed: false };
  return {
    task: {
      ...t,
      done,
      completedAt: done ? now : null,
      updatedAt: now,
      revision: t.revision + 1,
    },
    changed: true,
  };
}
