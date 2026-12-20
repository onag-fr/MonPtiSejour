import { type FormEvent, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  CircleCheck,
  EllipsisVertical,
  FolderInput,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  type ChecklistGroup,
  type ChecklistOperation,
  type ChecklistTask,
  checklistGroups,
  progressOf,
  type ReservationChecklist,
} from '@monptisejour/shared/checklist';
import { type Booking, fmt, status } from '@monptisejour/shared/domain';
import { newId } from '@monptisejour/shared/ids';
import { LIMITS } from '@monptisejour/shared/limits';
import { useSettings } from '../app/SettingsContext';
import type { ChecklistApi } from '../api/checklistSync';
import { BackButton } from '../components/BackButton';
import { ProgressBar } from '../components/PreparationSummary';
import { useChecklist } from '../hooks/useChecklist';

/**
 * Page dédiée de la checklist d'une réservation (V0.9.2.0, maquette 3 validée) : exécution de la
 * préparation, principalement sur smartphone. Initialisation à l'ouverture (P2), sauf séjour
 * terminé : consultation seule (P6).
 */
export function ReservationChecklistPage({
  booking,
  now,
  api,
  onBack,
}: {
  booking: Booking | undefined;
  now: string;
  api: ChecklistApi;
  onBack: () => void;
}) {
  const config = useSettings();
  const header = (
    <>
      <div className="prep-back">
        <BackButton onClick={onBack} />
      </div>
      <h1>Préparation de l’hébergement</h1>
    </>
  );
  if (!booking)
    return (
      <div className="prep-page">
        {header}
        <p>Cette réservation n’existe plus : elle a été supprimée.</p>
      </div>
    );
  if (!config.preparation.enabled)
    return (
      <div className="prep-page">
        {header}
        <p>
          La préparation de l’hébergement est désactivée. Elle s’active dans Paramètres →
          Préparation de l’hébergement ; les checklists déjà créées sont conservées.
        </p>
      </div>
    );
  return (
    <div className="prep-page">
      {header}
      <p className="prep-guest">
        <strong className="guest-name">{booking.name}</strong>
        <br />
        <span className="muted">
          Arrivée le {fmt(booking.start)} à {booking.arrival}
        </span>
      </p>
      <Checklist
        key={booking.id}
        api={api}
        reservationId={booking.id}
        ended={status(booking, now) === 'past'}
      />
    </div>
  );
}

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

function Checklist({
  api,
  reservationId,
  ended,
}: {
  api: ChecklistApi;
  reservationId: string;
  ended: boolean;
}) {
  const { status, checklist, blocked, message, apply, retry } = useChecklist(
    api,
    reservationId,
    !ended,
  );
  const [hideDone, setHideDone] = useState(false);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ taskId: string; move: boolean } | null>(null);

  if (status === 'loading') return <p className="muted">Chargement de la checklist…</p>;
  if (status === 'error')
    return (
      <p role="alert">
        Checklist indisponible : serveur injoignable.{' '}
        <button type="button" onClick={() => location.reload()}>
          Réessayer
        </button>
      </p>
    );
  if (status === 'absent' || !checklist)
    return (
      <p>
        {ended ? 'Aucune checklist n’a été créée pour ce séjour.' : message || 'Aucune checklist.'}
      </p>
    );

  const readOnly = ended;
  const total = checklist.tasks.length;
  const done = checklist.tasks.filter((t) => t.done).length;
  const progress = progressOf(total, done, true);
  const groups = checklistGroups(checklist);
  const expand = (key: string) =>
    setCollapsed((s) => {
      const next = new Set(s);
      next.delete(key);
      return next;
    });
  const run = (op: ChecklistOperation) => {
    setMenu(null);
    apply(op);
  };

  return (
    <>
      {blocked && (
        <div className="notice" role="alert">
          {blocked} Vos modifications sont conservées sur cette page et seront renvoyées
          automatiquement.{' '}
          <button type="button" onClick={retry}>
            Réessayer
          </button>
        </div>
      )}
      {readOnly && (
        <p className="prep-readonly">
          <Check size={18} aria-hidden="true" />
          Séjour terminé : cette checklist est conservée dans l’historique et ne peut plus être
          modifiée.
        </p>
      )}
      <section className="prep-progress" aria-label="Progression de la préparation">
        <div className="prep-progress-top">
          <span className="prep-pct">{progress.percent} %</span>
          <span className="prep-count">
            {done}/{total} {done > 1 ? 'tâches réalisées' : 'tâche réalisée'}
          </span>
        </div>
        <ProgressBar progress={progress} />
        <div aria-live="polite">
          {!total ? (
            <p className="muted">
              {readOnly
                ? 'Aucune tâche pour ce séjour.'
                : 'Aucune tâche pour ce séjour. Ajoutez la première tâche ci-dessous.'}
            </p>
          ) : done === total ? (
            <p className="prep-state green">
              <CircleCheck size={18} aria-hidden="true" />
              L’hébergement est prêt !
            </p>
          ) : (
            <p className="muted">{plural(total - done, 'tâche restante', 'tâches restantes')}</p>
          )}
        </div>
      </section>
      <p role="status" className="muted">
        {message}
      </p>
      {!!total && (
        <label className="prep-filter">
          <input
            type="checkbox"
            checked={hideDone}
            onChange={(e) => setHideDone(e.target.checked)}
          />
          Masquer les tâches terminées
        </label>
      )}
      {groups.map((g) => (
        <Category
          key={g.key}
          group={g}
          open={!collapsed.has(g.key)}
          hideDone={hideDone}
          onToggle={() =>
            setCollapsed((s) => {
              const next = new Set(s);
              if (next.has(g.key)) next.delete(g.key);
              else next.add(g.key);
              return next;
            })
          }
        >
          {(task) => (
            <TaskRow
              key={task.id}
              task={task}
              group={g}
              checklist={checklist}
              readOnly={readOnly}
              editing={editing === task.id}
              menu={menu?.taskId === task.id ? menu : null}
              onMenu={(m) => setMenu(m)}
              onEdit={(on) => {
                setMenu(null);
                setEditing(on ? task.id : null);
              }}
              run={(op) => {
                if (op.type === 'update' && op.categoryId !== undefined)
                  expand(op.categoryId ?? op.section ?? 'general');
                run(op);
              }}
            />
          )}
        </Category>
      ))}
      {!readOnly && (
        <div className="prep-add">
          {adding ? (
            <AddTaskForm
              checklist={checklist}
              onCancel={() => setAdding(false)}
              onAdd={(task) => {
                setAdding(false);
                expand(task.categoryId ?? task.section);
                run({ type: 'add', task });
              }}
            />
          ) : (
            <button type="button" className="prep-outline" onClick={() => setAdding(true)}>
              <Plus size={18} aria-hidden="true" />
              Ajouter une tâche
            </button>
          )}
        </div>
      )}
    </>
  );
}

function Category({
  group,
  open,
  hideDone,
  onToggle,
  children,
}: {
  group: ChecklistGroup;
  open: boolean;
  hideDone: boolean;
  onToggle: () => void;
  children: (t: ChecklistTask) => React.ReactNode;
}) {
  const done = group.tasks.filter((t) => t.done).length;
  const shown = hideDone ? group.tasks.filter((t) => !t.done) : group.tasks;
  const body = `prep-group-${group.key}`;
  return (
    <section className={'prep-cat' + (done === group.tasks.length ? ' done' : '')}>
      <button
        type="button"
        className="prep-cat-head"
        aria-expanded={open}
        aria-controls={body}
        onClick={onToggle}
      >
        <span className="prep-cat-name">{group.name}</span>
        <span className="prep-cat-count" aria-label={`${done} sur ${group.tasks.length} réalisées`}>
          {done}/{group.tasks.length}
        </span>
        <ChevronDown size={18} className="prep-chevron" aria-hidden="true" />
      </button>
      <div className="prep-cat-body" id={body} hidden={!open}>
        {shown.length ? (
          <ul>{shown.map(children)}</ul>
        ) : (
          <p className="prep-all-done">Toutes les tâches sont terminées.</p>
        )}
      </div>
    </section>
  );
}

function TaskRow({
  task,
  group,
  checklist,
  readOnly,
  editing,
  menu,
  onMenu,
  onEdit,
  run,
}: {
  task: ChecklistTask;
  group: ChecklistGroup;
  checklist: ReservationChecklist;
  readOnly: boolean;
  editing: boolean;
  menu: { taskId: string; move: boolean } | null;
  onMenu: (m: { taskId: string; move: boolean } | null) => void;
  onEdit: (on: boolean) => void;
  run: (op: ChecklistOperation) => void;
}) {
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (!menu) return;
    ref.current?.querySelector<HTMLButtonElement>('.prep-menu button')?.focus();
    const close = (e: Event) => {
      if (
        e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)
      )
        onMenu(null);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [menu, onMenu]);
  if (editing)
    return (
      <li className="prep-task">
        <InlineEdit
          value={task.label}
          label="Libellé de la tâche"
          onCancel={() => onEdit(false)}
          onSave={(label) => {
            onEdit(false);
            if (label !== task.label) run({ type: 'update', taskId: task.id, label });
          }}
        />
      </li>
    );
  const index = group.tasks.indexOf(task);
  const previous = group.tasks[index - 1];
  const after = group.tasks[index + 2];
  return (
    <li ref={ref} className={'prep-task' + (task.done ? ' done' : '')}>
      <label>
        <input
          type="checkbox"
          checked={task.done}
          disabled={readOnly}
          onChange={(e) => run({ type: 'update', taskId: task.id, done: e.target.checked })}
        />
        <span>{task.label}</span>
      </label>
      {!readOnly && (
        <button
          type="button"
          className="prep-icon-btn"
          aria-haspopup="menu"
          aria-expanded={!!menu}
          aria-label={`Actions pour « ${task.label} »`}
          onClick={() => onMenu(menu ? null : { taskId: task.id, move: false })}
        >
          <EllipsisVertical size={18} aria-hidden="true" />
        </button>
      )}
      {menu &&
        (menu.move ? (
          <ul className="prep-menu" role="menu" aria-label="Changer de catégorie">
            {checklistGroups(checklist, true).map((g) => {
              const current = g.key === group.key;
              return (
                <li key={g.key} role="none">
                  <button
                    type="button"
                    role="menuitem"
                    aria-current={current || undefined}
                    onClick={() =>
                      current
                        ? onMenu(null)
                        : run({
                            type: 'update',
                            taskId: task.id,
                            categoryId: g.categoryId,
                            section: g.section,
                          })
                    }
                  >
                    {current ? (
                      <Check size={16} aria-hidden="true" />
                    ) : (
                      <FolderInput size={16} aria-hidden="true" />
                    )}
                    {g.name}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <ul className="prep-menu" role="menu">
            <li role="none">
              <button type="button" role="menuitem" onClick={() => onEdit(true)}>
                <Pencil size={16} aria-hidden="true" />
                Modifier
              </button>
            </li>
            <li role="none">
              <button
                type="button"
                role="menuitem"
                onClick={() => onMenu({ taskId: task.id, move: true })}
              >
                <FolderInput size={16} aria-hidden="true" />
                Changer de catégorie
              </button>
            </li>
            {previous && (
              <li role="none">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() =>
                    run({ type: 'update', taskId: task.id, beforeTaskId: previous.id })
                  }
                >
                  <ArrowUp size={16} aria-hidden="true" />
                  Monter
                </button>
              </li>
            )}
            {index < group.tasks.length - 1 && (
              <li role="none">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() =>
                    run({ type: 'update', taskId: task.id, beforeTaskId: after?.id ?? null })
                  }
                >
                  <ArrowDown size={16} aria-hidden="true" />
                  Descendre
                </button>
              </li>
            )}
            <li role="none">
              <button
                type="button"
                role="menuitem"
                className="prep-danger"
                onClick={() => {
                  if (
                    confirm(
                      `Supprimer la tâche « ${task.label} » de cette réservation ?\n\nLa checklist par défaut n’est pas modifiée.`,
                    )
                  )
                    run({ type: 'delete', taskId: task.id });
                  else onMenu(null);
                }}
              >
                <Trash2 size={16} aria-hidden="true" />
                Supprimer
              </button>
            </li>
          </ul>
        ))}
    </li>
  );
}

/** Modification d'un libellé sur place : Entrée valide, Échap annule. */
export function InlineEdit({
  value,
  label,
  onSave,
  onCancel,
}: {
  value: string;
  label: string;
  onSave: (v: string) => void;
  onCancel: () => void;
}) {
  const [text, setText] = useState(value);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim()) onSave(text.trim());
  };
  return (
    <form className="prep-inline-edit" onSubmit={submit}>
      <input
        autoFocus
        value={text}
        maxLength={LIMITS.checklistLabel}
        aria-label={label}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onCancel();
        }}
      />
      <button className="prep-icon-btn" aria-label="Valider" disabled={!text.trim()}>
        <Check size={18} aria-hidden="true" />
      </button>
      <button type="button" className="prep-icon-btn" aria-label="Annuler" onClick={onCancel}>
        <X size={18} aria-hidden="true" />
      </button>
    </form>
  );
}

/** Formulaire d'ajout intégré (section 7) : catégorie par défaut « Tâches spécifiques ». */
function AddTaskForm({
  checklist,
  onAdd,
  onCancel,
}: {
  checklist: ReservationChecklist;
  onAdd: (task: Extract<ChecklistOperation, { type: 'add' }>['task']) => void;
  onCancel: () => void;
}) {
  const [label, setLabel] = useState('');
  const groups = checklistGroups(checklist, true);
  const [key, setKey] = useState('specific');
  return (
    <form
      className="prep-form"
      onSubmit={(e) => {
        e.preventDefault();
        const g = groups.find((x) => x.key === key) ?? groups[groups.length - 1];
        if (label.trim())
          onAdd({ id: newId(), label: label.trim(), categoryId: g.categoryId, section: g.section });
      }}
    >
      <label htmlFor="prep-new-label">Nouvelle tâche</label>
      <input
        id="prep-new-label"
        autoFocus
        autoComplete="off"
        maxLength={LIMITS.checklistLabel}
        placeholder="Ex. : installer une chaise haute"
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onCancel();
        }}
      />
      <label htmlFor="prep-new-group">Catégorie</label>
      <select id="prep-new-group" value={key} onChange={(e) => setKey(e.target.value)}>
        {groups.map((g) => (
          <option key={g.key} value={g.key}>
            {g.name}
          </option>
        ))}
      </select>
      <div className="prep-form-actions">
        <button type="button" onClick={onCancel}>
          Annuler
        </button>
        <button className="primary" disabled={!label.trim()}>
          Ajouter
        </button>
      </div>
    </form>
  );
}
