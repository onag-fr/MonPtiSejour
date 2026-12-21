import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import type { Task } from '@monptisejour/shared/tasks';
import { taskFailure } from '../api/tasksSync';
import type { TasksStore } from '../app/TasksContext';

const dropKey = <V,>(m: ReadonlyMap<string, V>, key: string) => {
  const next = new Map(m);
  next.delete(key);
  return next;
};
const dropItem = (s: ReadonlySet<string>, key: string) => {
  const next = new Set(s);
  next.delete(key);
  return next;
};

/** Durée de l'effacement d'une tâche qui quitte la vue après confirmation (0,25 s). */
export const LEAVE_MS = 250;

export type TaskToggle = {
  /** Tâche en cours d'enregistrement → état demandé. */
  pending: ReadonlyMap<string, boolean>;
  leaving: ReadonlySet<string>;
  /** Échec de la dernière coche : message et nouvel essai. */
  failure: { text: string; retry: () => void } | null;
  /** Annonce pour les lecteurs d'écran (aucune notification visible, T5 du cahier des charges). */
  live: string;
  toggle: (task: Task, done: boolean) => void;
};

/**
 * Coche d'une tâche (V0.9.3.0, section 10 de l'analyse) : la case et le texte barré changent tout
 * de suite avec « Enregistrement… » ; l'état partagé (compteurs, badge du menu) ne change qu'après
 * la confirmation du serveur ; si la tâche ne doit plus être affichée (`stays` faux), elle
 * s'efface puis disparaît. En cas d'échec : état confirmé rétabli, message et « Réessayer ».
 * Pendant l'enregistrement, la case de cette tâche est inactive (aucune requête contradictoire).
 */
export function useTaskToggle(store: TasksStore, stays: (task: Task) => boolean): TaskToggle {
  const [pending, setPending] = useState<ReadonlyMap<string, boolean>>(new Map());
  const [leaving, setLeaving] = useState<ReadonlySet<string>>(new Set());
  const [failure, setFailure] = useState<TaskToggle['failure']>(null);
  const [live, setLive] = useState('');
  const mounted = useRef(true);
  const timers = useRef<number[]>([]);
  const staysRef = useRef(stays);
  staysRef.current = stays;
  useEffect(() => {
    mounted.current = true;
    const list = timers.current;
    return () => {
      mounted.current = false;
      list.forEach(clearTimeout);
    };
  }, []);

  const toggle = useCallback(
    (task: Task, done: boolean) => {
      if (pending.has(task.id)) return;
      setFailure(null);
      setLive('Enregistrement…');
      setPending((p) => new Map(p).set(task.id, done));
      store.api.setDone(task.id, done).then(
        (confirmed) => {
          store.confirm(confirmed);
          if (!mounted.current) return;
          setLive(`« ${confirmed.title} » ${done ? 'terminée' : 'à réaliser'}.`);
          if (staysRef.current(confirmed)) {
            setPending((p) => dropKey(p, task.id));
            return;
          }
          setLeaving((l) => new Set(l).add(task.id));
          timers.current.push(
            window.setTimeout(() => {
              if (!mounted.current) return;
              setLeaving((l) => dropItem(l, task.id));
              setPending((p) => dropKey(p, task.id));
            }, LEAVE_MS),
          );
        },
        (err) => {
          if (!mounted.current) return;
          const f = taskFailure(err);
          if (f.code === 'NOT_FOUND') void store.reload();
          setPending((p) => dropKey(p, task.id));
          setLive('');
          setFailure({
            text: `Modification non enregistrée : ${f.message} « ${task.title} » est restée ${task.done ? 'terminée' : 'à réaliser'}.`,
            retry: () => toggle(task, done),
          });
        },
      );
    },
    [pending, store],
  );
  return { pending, leaving, failure, live, toggle };
}

/**
 * Ligne d'une tâche (classes de la préparation, 27-preparation.css) : seule la case change l'état
 * (zone tactile de 44 px) ; l'intitulé ne réagit pas au clic ; le chevron, action distincte, ouvre
 * la fiche. `category` : nom affiché sous l'intitulé
 * (tableau de bord).
 */
export function TaskRow({
  task,
  toggle,
  onOpen,
  category,
}: {
  task: Task;
  toggle: TaskToggle;
  onOpen: (task: Task) => void;
  category?: string;
}) {
  const saving = toggle.pending.has(task.id);
  const done = saving ? !!toggle.pending.get(task.id) : task.done;
  return (
    <li
      className={
        'prep-task' + (done ? ' done' : '') + (toggle.leaving.has(task.id) ? ' leaving' : '')
      }
    >
      <div className="tasks-row-main">
        {/* Seule la case change l'état (décision du propriétaire, recette du 20 décembre 2026) ;
            zone tactile de 44 px autour d'elle, l'intitulé ne réagit pas au clic. */}
        <label className="tasks-check">
          <input
            type="checkbox"
            checked={done}
            aria-label={`Tâche terminée : ${task.title}`}
            aria-busy={saving || undefined}
            onChange={(e) => toggle.toggle(task, e.target.checked)}
          />
        </label>
        <span className="tasks-row-text">
          {task.title}
          {category && <small className="tasks-cat-hint">{category}</small>}
          {saving && <small className="tasks-saving">Enregistrement…</small>}
        </span>
      </div>
      <button
        type="button"
        className="prep-icon-btn tasks-open-btn"
        aria-label={`Ouvrir la tâche « ${task.title} »`}
        onClick={() => onOpen(task)}
      >
        <ChevronRight size={18} aria-hidden="true" />
      </button>
    </li>
  );
}

/** Bandeau d'échec d'une coche, avec nouvel essai. */
export function TaskFailure({ toggle }: { toggle: TaskToggle }) {
  if (!toggle.failure) return null;
  return (
    <div className="notice tasks-alert" role="alert">
      {toggle.failure.text}{' '}
      <button type="button" onClick={toggle.failure.retry}>
        Réessayer
      </button>
    </div>
  );
}
