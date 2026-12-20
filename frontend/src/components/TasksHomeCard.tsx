import { ChevronRight, Plus } from 'lucide-react';
import { categoryOf, latestOpen, type Task, taskCounts } from '@monptisejour/shared/tasks';
import { useSettings } from '../app/SettingsContext';
import { useTasks } from '../app/TasksContext';
import { TaskFailure, TaskRow, useTaskToggle } from './TaskRow';

/**
 * Synthèse « Tâches à réaliser » du tableau de bord (V0.9.3.0, maquette 5, arbitrage T8) : carte
 * indépendante de « Prochain séjour », placée après « Prochains événements ». Nombre de tâches à
 * réaliser (même liste que le badge du menu et la page Tâches) et les trois plus récentes ; coche
 * directe (la suivante prend la place après confirmation), chevron vers la fiche, « Voir
 * toutes », ajout. Ni export, ni impression, ni partage : jamais imprimée avec l'Accueil.
 */
export function TasksHomeCard({
  onOpen,
  onSeeAll,
  onCreate,
}: {
  onOpen: (task: Task) => void;
  onSeeAll: () => void;
  onCreate: () => void;
}) {
  const settings = useSettings().tasks;
  const store = useTasks();
  const toggle = useTaskToggle(store, (t) => !t.done);
  if (!settings.enabled) return null;
  const { open } = taskCounts(store.tasks);
  const kept = store.tasks.filter((t) => toggle.pending.has(t.id) || toggle.leaving.has(t.id));
  const shown = [
    ...kept,
    ...latestOpen(
      store.tasks.filter((t) => !kept.includes(t)),
      Math.max(0, 3 - kept.length),
    ),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));
  const categoryName = (t: Task) =>
    settings.categories.find((c) => c.id === categoryOf(t, settings))?.name;
  return (
    <section
      className="panel section-card tasks-home prep-no-print"
      aria-labelledby="tasks-home-title"
    >
      <div className="section-header">
        <h2 className="section-title" id="tasks-home-title">
          Tâches à réaliser
        </h2>
        <div className="section-header-actions">
          <button type="button" className="prep-link-btn" onClick={onSeeAll}>
            Voir toutes <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
      <TaskFailure toggle={toggle} />
      {store.status === 'unknown' ? (
        <p className="muted tasks-home-count">Chargement des tâches…</p>
      ) : store.status === 'error' ? (
        <p className="muted tasks-home-count">Tâches indisponibles : serveur injoignable.</p>
      ) : open || shown.length ? (
        <>
          <p className="tasks-home-count">
            <b>{open}</b> {open > 1 ? 'tâches à réaliser' : 'tâche à réaliser'}
          </p>
          <ul>
            {shown.map((t) => (
              <TaskRow
                key={t.id}
                task={t}
                toggle={toggle}
                onOpen={onOpen}
                category={categoryName(t)}
              />
            ))}
          </ul>
        </>
      ) : (
        <p className="muted tasks-home-count">Aucune tâche à réaliser.</p>
      )}
      <p className="visually-hidden" role="status" aria-live="polite">
        {toggle.live}
      </p>
      <div className="prep-add">
        <button type="button" className="prep-outline" onClick={onCreate}>
          <Plus size={18} aria-hidden="true" />
          Ajouter une tâche
        </button>
      </div>
    </section>
  );
}
