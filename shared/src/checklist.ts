/**
 * Préparation de l'hébergement (V0.9.2.0, docs/analysis/ANALYSE_0.9.2.0.md) : modèle de checklist
 * (paramètres) et checklist de chaque réservation, copiée du modèle à la première ouverture puis
 * totalement indépendante. Fonctions pures : validation, copie, progression et état calculés (jamais
 * stockés), regroupements d'affichage et opérations ciblées par tâche, appliquées par le serveur à
 * l'état le plus récent (arbitrage P3, ADR-070). Nommée « checklist » pour ne pas la confondre avec
 * le temps de préparation entre deux séjours (paramètre `prep`).
 */
import { LIMITS } from './limits';

export type ChecklistCategory = { id: string; name: string };
/** Tâche du modèle ; l'ordre du tableau fait foi. `categoryId` null : sans catégorie. */
export type TemplateTask = { id: string; categoryId: string | null; label: string };
export type ChecklistTemplate = {
  /** Désactivée par défaut (P8) : accès et indicateurs masqués, données conservées. */
  enabled: boolean;
  categories: ChecklistCategory[];
  tasks: TemplateTask[];
};
/** Regroupement d'une tâche sans catégorie : « Tâches générales » ou « Tâches spécifiques ». */
export type ChecklistSection = 'general' | 'specific';
export type ChecklistTask = {
  id: string;
  /** Catégorie de la checklist ; null : regroupement donné par `section`. */
  categoryId: string | null;
  section: ChecklistSection;
  label: string;
  done: boolean;
  /** Date de réalisation (ISO, UTC) ; null si non réalisée. */
  completedAt: string | null;
  /** Origine : tâche ajoutée à cette réservation (distincte de son regroupement). */
  custom: boolean;
  updatedAt: string;
};
export type ReservationChecklist = {
  reservationId: string;
  initializedAt: string;
  updatedAt: string;
  /** Compteur des modifications : repère une modification faite sur un autre appareil. */
  revision: number;
  /** Copie figée des catégories du modèle à l'initialisation. */
  categories: ChecklistCategory[];
  tasks: ChecklistTask[];
};

export const EMPTY_TEMPLATE: ChecklistTemplate = { enabled: false, categories: [], tasks: [] };
export const SECTION_NAMES: Record<ChecklistSection, string> = {
  general: 'Tâches générales',
  specific: 'Tâches spécifiques',
};

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const validId = (v: unknown): v is string =>
  typeof v === 'string' && v.length > 0 && v.length <= LIMITS.id;
const validDateTime = (v: unknown): v is string =>
  typeof v === 'string' && v.length <= 40 && !Number.isNaN(Date.parse(v));

/** Libellé de tâche ou nom de catégorie : non blanc, 150 caractères au plus. */
export const validChecklistLabel = (v: unknown): v is string =>
  typeof v === 'string' && !!v.trim() && v.length <= LIMITS.checklistLabel;

function categoryErrors(list: unknown, what: string): string[] {
  if (!Array.isArray(list)) return [`${what} : catégories absentes`];
  if (list.length > LIMITS.checklistCategories)
    return [`${what} : ${list.length} catégories (${LIMITS.checklistCategories} au plus)`];
  const errors: string[] = [];
  if (!list.every((c) => isObject(c) && validId(c.id) && validChecklistLabel(c.name)))
    errors.push(`${what} : catégorie invalide`);
  else if (new Set(list.map((c: ChecklistCategory) => c.id)).size !== list.length)
    errors.push(`${what} : catégorie en double`);
  return errors;
}

/** Erreurs du modèle (paramètres) ; liste vide si valide. */
export function templateErrors(t: unknown): string[] {
  const what = 'Checklist par défaut';
  if (!isObject(t)) return [`${what} absente`];
  const errors: string[] = [];
  if (typeof t.enabled !== 'boolean') errors.push(`${what} : activation invalide`);
  errors.push(...categoryErrors(t.categories, what));
  if (!Array.isArray(t.tasks)) return [...errors, `${what} : tâches absentes`];
  if (t.tasks.length > LIMITS.checklistTasks)
    return [...errors, `${what} : ${t.tasks.length} tâches (${LIMITS.checklistTasks} au plus)`];
  const categories = new Set(
    Array.isArray(t.categories) ? t.categories.map((c) => (isObject(c) ? c.id : undefined)) : [],
  );
  if (
    !t.tasks.every(
      (x) =>
        isObject(x) &&
        validId(x.id) &&
        validChecklistLabel(x.label) &&
        (x.categoryId === null || categories.has(x.categoryId)),
    )
  )
    errors.push(`${what} : tâche invalide`);
  else if (new Set(t.tasks.map((x: TemplateTask) => x.id)).size !== t.tasks.length)
    errors.push(`${what} : tâche en double`);
  return errors;
}
export const validTemplate = (t: unknown): t is ChecklistTemplate => !templateErrors(t).length;

/** Erreurs d'une checklist de réservation ; liste vide si valide. */
export function checklistErrors(c: unknown): string[] {
  if (!isObject(c)) return ['checklist invalide'];
  const errors: string[] = [];
  if (!validId(c.reservationId)) errors.push('réservation de la checklist invalide');
  if (!validDateTime(c.initializedAt) || !validDateTime(c.updatedAt))
    errors.push('dates de la checklist invalides');
  if (!Number.isInteger(c.revision) || (c.revision as number) < 0)
    errors.push('révision de la checklist invalide');
  errors.push(...categoryErrors(c.categories, 'checklist'));
  if (!Array.isArray(c.tasks)) return [...errors, 'tâches de la checklist absentes'];
  if (c.tasks.length > LIMITS.checklistTasks)
    return [...errors, `checklist : ${c.tasks.length} tâches (${LIMITS.checklistTasks} au plus)`];
  const categories = new Set(
    Array.isArray(c.categories) ? c.categories.map((x) => (isObject(x) ? x.id : undefined)) : [],
  );
  if (
    !c.tasks.every(
      (x) =>
        isObject(x) &&
        validId(x.id) &&
        validChecklistLabel(x.label) &&
        (x.categoryId === null || categories.has(x.categoryId)) &&
        (x.section === 'general' || x.section === 'specific') &&
        typeof x.done === 'boolean' &&
        (x.completedAt === null || validDateTime(x.completedAt)) &&
        typeof x.custom === 'boolean' &&
        validDateTime(x.updatedAt),
    )
  )
    errors.push('tâche de la checklist invalide');
  else if (new Set(c.tasks.map((x: ChecklistTask) => x.id)).size !== c.tasks.length)
    errors.push('tâche de la checklist en double');
  return errors;
}

/** Modèle réduit à ses champs connus (champs inconnus supprimés, AUD-01). */
export function pickTemplate(t: ChecklistTemplate): ChecklistTemplate {
  return {
    enabled: t.enabled,
    categories: t.categories.map((c) => ({ id: c.id, name: c.name })),
    tasks: t.tasks.map((x) => ({ id: x.id, categoryId: x.categoryId, label: x.label })),
  };
}
/** Checklist réduite à ses champs connus. */
export function pickChecklist(c: ReservationChecklist): ReservationChecklist {
  return {
    reservationId: c.reservationId,
    initializedAt: c.initializedAt,
    updatedAt: c.updatedAt,
    revision: c.revision,
    categories: c.categories.map((x) => ({ id: x.id, name: x.name })),
    tasks: c.tasks.map((x) => ({
      id: x.id,
      categoryId: x.categoryId,
      section: x.section,
      label: x.label,
      done: x.done,
      completedAt: x.completedAt,
      custom: x.custom,
      updatedAt: x.updatedAt,
    })),
  };
}

/**
 * Copie du modèle pour une réservation (cycle de vie, P2) : catégories, tâches, libellés,
 * associations et ordre, avec de nouveaux identifiants ; toutes les tâches non réalisées.
 */
export function createChecklist(
  template: ChecklistTemplate,
  reservationId: string,
  now: string,
  newId: () => string,
): ReservationChecklist {
  const ids = new Map<string, string>();
  const categories = template.categories.map((c) => {
    const id = newId();
    ids.set(c.id, id);
    return { id, name: c.name };
  });
  return {
    reservationId,
    initializedAt: now,
    updatedAt: now,
    revision: 0,
    categories,
    tasks: template.tasks.map((x) => ({
      id: newId(),
      categoryId: x.categoryId === null ? null : (ids.get(x.categoryId) ?? null),
      section: 'general',
      label: x.label,
      done: false,
      completedAt: null,
      custom: false,
      updatedAt: now,
    })),
  };
}

export type ChecklistGroup = {
  /** Identifiant de catégorie, ou `general` / `specific` (sections virtuelles). */
  key: string;
  name: string;
  categoryId: string | null;
  section: ChecklistSection;
  tasks: ChecklistTask[];
};
/** Groupe d'une tâche : sa catégorie, sinon sa section. */
export const groupKey = (t: Pick<ChecklistTask, 'categoryId' | 'section'>) =>
  t.categoryId ?? t.section;

/**
 * Regroupements affichés, dans l'ordre : catégories, Tâches générales, Tâches spécifiques.
 * Avec `all`, les groupes vides sont inclus (choix de la catégorie d'une tâche) ; sinon masqués.
 */
export function checklistGroups(
  c: Pick<ReservationChecklist, 'categories' | 'tasks'>,
  all = false,
) {
  const groups: ChecklistGroup[] = [
    ...c.categories.map((x) => ({
      key: x.id,
      name: x.name,
      categoryId: x.id,
      section: 'general' as const,
      tasks: [] as ChecklistTask[],
    })),
    ...(['general', 'specific'] as const).map((s) => ({
      key: s,
      name: SECTION_NAMES[s],
      categoryId: null,
      section: s,
      tasks: [] as ChecklistTask[],
    })),
  ];
  const byKey = new Map(groups.map((g) => [g.key, g]));
  for (const t of c.tasks) (byKey.get(groupKey(t)) ?? byKey.get(t.section))?.tasks.push(t);
  return all ? groups : groups.filter((g) => g.tasks.length);
}

export type ChecklistState = 'todo' | 'progress' | 'ready' | 'unset' | 'none';
export type ChecklistProgress = {
  total: number;
  done: number;
  remaining: number;
  /** Arrondi de réalisé / total × 100 ; 0 sans tâche (jamais de division par zéro). */
  percent: number;
  state: ChecklistState;
};
export const STATE_LABELS: Record<ChecklistState, string> = {
  todo: 'À préparer',
  progress: 'Préparation en cours',
  ready: 'Hébergement prêt',
  unset: 'Aucune tâche configurée',
  none: 'Aucune tâche à réaliser',
};

/**
 * Progression et état (cahier des charges, section 8) : une checklist vide n'est jamais prête ;
 * avant initialisation, le modèle donne le total sans rien créer.
 */
export function progressOf(total: number, done: number, initialized: boolean): ChecklistProgress {
  const state: ChecklistState =
    total === 0
      ? initialized
        ? 'none'
        : 'unset'
      : done === 0
        ? 'todo'
        : done < total
          ? 'progress'
          : 'ready';
  return {
    total,
    done,
    remaining: total - done,
    percent: total ? Math.round((done / total) * 100) : 0,
    state,
  };
}
/** Progression d'une checklist initialisée, ou du modèle avant initialisation. */
export function checklistProgress(
  checklist: Pick<ReservationChecklist, 'tasks'> | null | undefined,
  template: Pick<ChecklistTemplate, 'tasks'>,
): ChecklistProgress {
  return checklist
    ? progressOf(checklist.tasks.length, checklist.tasks.filter((t) => t.done).length, true)
    : progressOf(template.tasks.length, 0, false);
}

/** Ajout d'une tâche : identifiant fourni par le client (nouvel essai sans doublon). */
export type AddTaskOperation = {
  type: 'add';
  task: { id: string; label: string; categoryId: string | null; section: ChecklistSection };
};
/**
 * Modification d'une tâche : seules les propriétés présentes changent (fusion entre appareils).
 * `beforeTaskId` : place la tâche avant celle-ci (même regroupement), null : à la fin du groupe ;
 * absent : position conservée, sauf changement de regroupement (fin du nouveau groupe).
 */
export type UpdateTaskOperation = {
  type: 'update';
  taskId: string;
  done?: boolean;
  label?: string;
  categoryId?: string | null;
  section?: ChecklistSection;
  beforeTaskId?: string | null;
};
export type DeleteTaskOperation = { type: 'delete'; taskId: string };
export type ChecklistOperation = AddTaskOperation | UpdateTaskOperation | DeleteTaskOperation;

export type OperationResult =
  | { ok: true; checklist: ReservationChecklist; changed: boolean }
  | { ok: false; reason: 'not-found' | 'invalid' | 'limit' };

/** Fin du groupe `key` dans l'ordre du tableau : la tâche est insérée après le dernier membre. */
function insertInGroup(tasks: ChecklistTask[], task: ChecklistTask, beforeTaskId?: string | null) {
  const key = groupKey(task);
  const before =
    beforeTaskId === undefined || beforeTaskId === null
      ? -1
      : tasks.findIndex((t) => t.id === beforeTaskId && groupKey(t) === key);
  if (before >= 0) return tasks.splice(before, 0, task);
  let last = -1;
  tasks.forEach((t, i) => groupKey(t) === key && (last = i));
  tasks.splice(last >= 0 ? last + 1 : tasks.length, 0, task);
}

/**
 * Applique une opération à l'état le plus récent (pur, sans modifier l'objet reçu). Ajout d'une
 * tâche existante et suppression d'une tâche absente : sans effet (idempotence). Une opération
 * sans changement ne modifie ni la révision ni la date.
 */
export function applyOperation(
  checklist: ReservationChecklist,
  op: ChecklistOperation,
  now: string,
): OperationResult {
  const c = structuredClone(checklist);
  const hasCategory = (id: string | null) => id === null || c.categories.some((x) => x.id === id);
  const done = (changed: boolean): OperationResult =>
    changed
      ? { ok: true, changed, checklist: { ...c, revision: c.revision + 1, updatedAt: now } }
      : { ok: true, changed, checklist };
  if (op.type === 'add') {
    const t = op.task;
    if (c.tasks.some((x) => x.id === t.id)) return done(false);
    if (
      !validId(t.id) ||
      !validChecklistLabel(t.label) ||
      !hasCategory(t.categoryId) ||
      (t.section !== 'general' && t.section !== 'specific')
    )
      return { ok: false, reason: 'invalid' };
    if (c.tasks.length >= LIMITS.checklistTasks) return { ok: false, reason: 'limit' };
    insertInGroup(c.tasks, {
      id: t.id,
      categoryId: t.categoryId,
      section: t.section,
      label: t.label.trim(),
      done: false,
      completedAt: null,
      custom: true,
      updatedAt: now,
    });
    return done(true);
  }
  const index = c.tasks.findIndex((x) => x.id === op.taskId);
  if (op.type === 'delete') {
    if (index < 0) return done(false);
    c.tasks.splice(index, 1);
    return done(true);
  }
  if (index < 0) return { ok: false, reason: 'not-found' };
  const task = c.tasks[index];
  if (
    (op.done !== undefined && typeof op.done !== 'boolean') ||
    (op.label !== undefined && !validChecklistLabel(op.label)) ||
    (op.categoryId !== undefined && !hasCategory(op.categoryId)) ||
    (op.section !== undefined && op.section !== 'general' && op.section !== 'specific')
  )
    return { ok: false, reason: 'invalid' };
  const next: ChecklistTask = { ...task };
  if (op.done !== undefined && op.done !== task.done) {
    next.done = op.done;
    next.completedAt = op.done ? now : null;
  }
  if (op.label !== undefined) next.label = op.label.trim();
  if (op.categoryId !== undefined) next.categoryId = op.categoryId;
  if (op.section !== undefined) next.section = op.section;
  const regrouped = groupKey(next) !== groupKey(task);
  const moved = regrouped || op.beforeTaskId !== undefined;
  const changed =
    moved ||
    next.done !== task.done ||
    next.label !== task.label ||
    next.categoryId !== task.categoryId ||
    next.section !== task.section;
  if (!changed) return done(false);
  next.updatedAt = now;
  if (moved) {
    c.tasks.splice(index, 1);
    insertInGroup(c.tasks, next, op.beforeTaskId === task.id ? undefined : op.beforeTaskId);
    const same =
      JSON.stringify(c.tasks.map((t) => t.id)) === JSON.stringify(checklist.tasks.map((t) => t.id));
    if (same && !regrouped && next.done === task.done && next.label === task.label)
      return done(false);
  } else c.tasks[index] = next;
  return done(true);
}
