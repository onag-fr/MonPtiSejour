import type { Dispatch, SetStateAction } from 'react';
import { CircleCheck, Plus, RotateCcw } from 'lucide-react';
import {
  filterTasks,
  isDefaultSearch,
  matchesFilter,
  NO_CATEGORY,
  NO_CATEGORY_KEY,
  type Task,
  type TaskFilter,
  taskCounts,
  taskGroups,
  type TaskView,
} from '@monptisejour/shared/tasks';
import { useSettings } from '../app/SettingsContext';
import { useTasks } from '../app/TasksContext';
import { CategoryCard } from '../components/checklistUi';
import { TaskFailure, TaskRow, useTaskToggle } from '../components/TaskRow';

/** Contexte de la liste conservé pendant la navigation (App), cartes repliées comprises. */
export type TaskListState = TaskView & { collapsed: readonly string[] };

const FILTERS: { value: TaskFilter; label: string }[] = [
  { value: 'open', label: 'À réaliser' },
  { value: 'done', label: 'Terminées' },
  { value: 'all', label: 'Toutes' },
];
const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

/**
 * Page « Tâches » (V0.9.3.0, maquette 1 validée) : liste permanente des actions de l'hébergement,
 * sans barre de progression. Deux compteurs indépendants des filtres, filtre « À réaliser » par
 * défaut (T5), recherche sans accents, catégorie, cartes repliables par catégorie (« Sans
 * catégorie » en dernier), coche enregistrée aussitôt et retirée de la vue après confirmation.
 */
export function TasksPage({
  view: rawView,
  setView,
  onCreate,
  onOpen,
}: {
  view: TaskListState;
  setView: Dispatch<SetStateAction<TaskListState>>;
  onCreate: () => void;
  onOpen: (task: Task) => void;
}) {
  const settings = useSettings().tasks;
  const store = useTasks();
  // Catégorie filtrée supprimée entre-temps : toutes les catégories.
  const view =
    rawView.category === 'all' ||
    rawView.category === NO_CATEGORY_KEY ||
    settings.categories.some((c) => c.id === rawView.category)
      ? rawView
      : { ...rawView, category: 'all' };
  const toggle = useTaskToggle(store, (t) => matchesFilter(t, view.filter));
  const head = (
    <div className="tasks-head">
      <h1>Tâches</h1>
      {settings.enabled && (
        <button type="button" className="primary" onClick={onCreate}>
          <Plus size={18} aria-hidden="true" /> Nouvelle tâche
        </button>
      )}
    </div>
  );
  if (!settings.enabled)
    return (
      <div className="tasks-page">
        {head}
        <p>
          La gestion des tâches est désactivée. Elle s’active dans Paramètres → Gestion des tâches ;
          les tâches déjà saisies sont conservées.
        </p>
      </div>
    );
  if (store.status === 'unknown')
    return (
      <div className="tasks-page">
        {head}
        <p className="muted">Chargement des tâches…</p>
      </div>
    );
  if (store.status === 'error')
    return (
      <div className="tasks-page">
        {head}
        <p role="alert">
          Tâches indisponibles : serveur injoignable.{' '}
          <button type="button" onClick={() => void store.reload()}>
            Réessayer
          </button>
        </p>
      </div>
    );

  const counts = taskCounts(store.tasks);
  // Tâches en cours d'enregistrement ou d'effacement : encore affichées dans leur vue d'origine.
  const visible = store.tasks.filter(
    (t) =>
      filterTasks([t], view, settings).length > 0 ||
      ((toggle.pending.has(t.id) || toggle.leaving.has(t.id)) &&
        filterTasks([t], { ...view, filter: 'all' }, settings).length > 0),
  );
  const groups = taskGroups(visible, settings);
  const set = (patch: Partial<TaskListState>) => setView((v) => ({ ...v, ...patch }));
  const toggleCard = (key: string) =>
    setView((v) => ({
      ...v,
      collapsed: v.collapsed.includes(key)
        ? v.collapsed.filter((k) => k !== key)
        : [...v.collapsed, key],
    }));
  const defaults = isDefaultSearch(view);

  let body;
  if (!store.tasks.length)
    body = (
      <div className="prep-empty tasks-empty-state">
        <p>Aucune tâche pour le moment. Ajoutez votre première tâche.</p>
        <div className="bar">
          <button type="button" className="prep-outline" onClick={onCreate}>
            <Plus size={18} aria-hidden="true" />
            Ajouter une tâche
          </button>
        </div>
      </div>
    );
  else if (!groups.length && defaults && view.filter === 'open')
    body = (
      <div className="prep-empty tasks-empty-state">
        <p className="prep-state green">
          <CircleCheck size={18} aria-hidden="true" />
          Toutes vos tâches sont terminées.
        </p>
      </div>
    );
  else if (!groups.length && defaults && view.filter === 'done')
    body = (
      <div className="prep-empty tasks-empty-state">
        <p>Aucune tâche terminée pour le moment.</p>
      </div>
    );
  else if (!groups.length)
    body = (
      <div className="prep-empty tasks-empty-state">
        <p>Aucune tâche ne correspond à vos filtres.</p>
        <div className="bar">
          <button
            type="button"
            className="prep-outline"
            onClick={() => set({ query: '', category: 'all' })}
          >
            <RotateCcw size={18} aria-hidden="true" />
            Réinitialiser les filtres
          </button>
        </div>
      </div>
    );
  else
    body = groups.map((g) => (
      <CategoryCard
        key={g.key}
        bodyId={`tasks-group-${g.key}`}
        name={g.name}
        count={g.tasks.length}
        countLabel={plural(g.tasks.length, 'tâche affichée', 'tâches affichées')}
        open={!view.collapsed.includes(g.key)}
        onToggle={() => toggleCard(g.key)}
      >
        <ul>
          {g.tasks.map((t) => (
            <TaskRow key={t.id} task={t} toggle={toggle} onOpen={onOpen} />
          ))}
        </ul>
      </CategoryCard>
    ));

  return (
    <div className="tasks-page">
      {head}
      <div className="tasks-counters">
        <div className="stat-card">
          <strong className="stat-card-value">{counts.open}</strong>
          <span className="stat-card-label">À réaliser</span>
        </div>
        <div className="stat-card">
          <strong className="stat-card-value">{counts.done}</strong>
          <span className="stat-card-label">Terminées</span>
        </div>
      </div>
      <div
        className="reservation-filters tasks-segments"
        role="group"
        aria-label="Tâches affichées"
      >
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            className={view.filter === f.value ? 'active' : ''}
            aria-pressed={view.filter === f.value}
            onClick={() => set({ filter: f.value })}
          >
            {f.label}
          </button>
        ))}
      </div>
      <div className="tasks-tools">
        <label className="field tasks-search">
          Rechercher
          <input
            type="search"
            placeholder="Intitulé ou description"
            autoComplete="off"
            value={view.query}
            onChange={(e) => set({ query: e.target.value })}
          />
        </label>
        <label className="field tasks-category">
          Catégorie
          <select value={view.category} onChange={(e) => set({ category: e.target.value })}>
            <option value="all">Toutes les catégories</option>
            {settings.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
            <option value={NO_CATEGORY_KEY}>{NO_CATEGORY}</option>
          </select>
        </label>
      </div>
      <TaskFailure toggle={toggle} />
      <p className="visually-hidden" role="status" aria-live="polite">
        {toggle.live}
      </p>
      {body}
    </div>
  );
}
