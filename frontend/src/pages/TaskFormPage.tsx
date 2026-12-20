import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { ExternalLink, Trash2 } from 'lucide-react';
import { PROPERTY_TIME_ZONE } from '@monptisejour/shared/clock';
import { newId } from '@monptisejour/shared/ids';
import { LIMITS } from '@monptisejour/shared/limits';
import {
  categoryOf,
  cleanInput,
  descriptionLinks,
  inputError,
  type Task,
  type TaskSettings,
  NO_CATEGORY,
} from '@monptisejour/shared/tasks';
import { type TaskChanges, taskFailure } from '../api/tasksSync';
import { useSettings } from '../app/SettingsContext';
import { useTasks } from '../app/TasksContext';
import { BackButton } from '../components/BackButton';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';

type Fields = { title: string; categoryId: string; description: string; done: boolean };

const longDate = new Intl.DateTimeFormat('fr-FR', {
  timeZone: PROPERTY_TIME_ZONE,
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
/** Date civile de l'hébergement (« 20 décembre 2026 »). */
export const formatTaskDate = (iso: string) => longDate.format(new Date(iso));

const EMPTY: Fields = { title: '', categoryId: '', description: '', done: false };
/** Champs de la fiche d'une tâche enregistrée (catégorie supprimée : « Sans catégorie »). */
const fieldsOf = (t: Task, s: TaskSettings): Fields => ({
  title: t.title,
  categoryId: categoryOf(t, s) ?? '',
  description: t.description ?? '',
  done: t.done,
});

/**
 * Fiche d'une tâche (V0.9.3.0, maquettes 2 et 3 validées) : création (seul l'intitulé est
 * obligatoire) ou modification, enregistrée par « Enregistrer » (état compris, T12) ; « Annuler »
 * n'enregistre rien. Validation dans l'interface et sur le serveur, double envoi ignoré, saisie
 * conservée en cas d'échec, modification faite ailleurs signalée (412) sans perte de saisie.
 * Liens HTTP(S) de la description ouverts dans un nouvel onglet (T11).
 */
export function TaskFormPage({
  id,
  onBack,
  onSaved,
}: {
  /** Absent : création. */
  id?: string;
  onBack: () => void;
  /** Après un enregistrement ou une suppression confirmés. */
  onSaved: (kind: 'created' | 'updated' | 'deleted') => void;
}) {
  const settings = useSettings().tasks;
  const store = useTasks();
  const editing = id !== undefined;
  const task = editing ? store.tasks.find((t) => t.id === id) : undefined;
  const header = (title: string) => (
    <>
      <div className="prep-back">
        <BackButton onClick={onBack} />
      </div>
      <h1>{title}</h1>
    </>
  );
  if (!settings.enabled)
    return (
      <div className="prep-page tasks-page">
        {header(editing ? 'Modifier une tâche' : 'Nouvelle tâche')}
        <p>
          La gestion des tâches est désactivée. Elle s’active dans Paramètres → Gestion des tâches ;
          les tâches déjà saisies sont conservées.
        </p>
      </div>
    );
  if (editing && store.status !== 'ready')
    return (
      <div className="prep-page tasks-page">
        {header('Modifier une tâche')}
        {store.status === 'error' ? (
          <p role="alert">
            Tâche indisponible : serveur injoignable.{' '}
            <button type="button" onClick={() => void store.reload()}>
              Réessayer
            </button>
          </p>
        ) : (
          <p className="muted">Chargement de la tâche…</p>
        )}
      </div>
    );
  if (editing && !task)
    return (
      <div className="prep-page tasks-page">
        {header('Modifier une tâche')}
        <p>Cette tâche n’existe plus : elle a été supprimée.</p>
      </div>
    );
  return (
    <TaskForm key={id ?? 'new'} task={task} onBack={onBack} onSaved={onSaved} header={header} />
  );
}

function TaskForm({
  task,
  onBack,
  onSaved,
  header,
}: {
  task?: Task;
  onBack: () => void;
  onSaved: (kind: 'created' | 'updated' | 'deleted') => void;
  header: (title: string) => ReactNode;
}) {
  const settings = useSettings().tasks;
  const store = useTasks();
  const [base, setBase] = useState<{ fields: Fields; revision: number }>(() =>
    task
      ? { fields: fieldsOf(task, settings), revision: task.revision }
      : { fields: EMPTY, revision: 0 },
  );
  const [fields, setFields] = useState<Fields>(base.fields);
  const [saving, setSaving] = useState(false);
  const [titleError, setTitleError] = useState(false);
  const [error, setError] = useState<{ text: string; conflict?: boolean } | null>(null);
  const [resync, setResync] = useState(false);
  // Identifiant fixé à l'ouverture : une nouvelle tentative ne crée pas de doublon.
  const newTaskId = useRef(task ? '' : newId());
  const dialog = useRef<HTMLDialogElement>(null);
  const titleInput = useRef<HTMLInputElement>(null);
  const dirty = (Object.keys(fields) as (keyof Fields)[]).some((k) => fields[k] !== base.fields[k]);
  const guard = useUnsavedChangesGuard(
    dirty,
    'Des modifications ne sont pas enregistrées. Quitter quand même ?',
  );

  // « Afficher la version actuelle » après un conflit : champs et révision relus.
  const current = task ? store.tasks.find((t) => t.id === task.id) : undefined;
  useEffect(() => {
    if (!resync || !current) return;
    const next = { fields: fieldsOf(current, settings), revision: current.revision };
    setBase(next);
    setFields(next.fields);
    setError(null);
    setResync(false);
  }, [resync, current, settings]);

  const set = (patch: Partial<Fields>) => setFields((f) => ({ ...f, ...patch }));
  const finish = (kind: 'created' | 'updated' | 'deleted') => {
    guard.allowNavigation();
    onSaved(kind);
  };
  const fail = (err: unknown, verb: string) => {
    const f = taskFailure(err);
    if (f.code === 'NOT_FOUND') void store.reload();
    setError({
      text: `${verb} impossible : ${f.message}`,
      conflict: f.code === 'PRECONDITION_FAILED',
    });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return; // double envoi ignoré
    const input = cleanInput({
      title: fields.title,
      description: fields.description,
      categoryId: fields.categoryId || null,
    });
    const reason = inputError(input, settings);
    if (reason === 'title') {
      setTitleError(true);
      titleInput.current?.focus();
      return;
    }
    setTitleError(false);
    if (reason) {
      setError({
        text:
          reason === 'category'
            ? 'Enregistrement impossible : cette catégorie a été supprimée ; choisissez-en une autre.'
            : 'Enregistrement impossible : description trop longue.',
      });
      return;
    }
    setError(null);
    setSaving(true);
    try {
      if (!task) {
        store.confirm(await store.api.create(newTaskId.current, input));
        finish('created');
        return;
      }
      const changes: TaskChanges = {};
      if (input.title !== task.title) changes.title = input.title;
      if (input.description !== task.description) changes.description = input.description;
      if (input.categoryId !== categoryOf(task, settings)) changes.categoryId = input.categoryId;
      if (fields.done !== base.fields.done) changes.done = fields.done;
      store.confirm(await store.api.update(task.id, base.revision, changes));
      finish('updated');
    } catch (err) {
      fail(err, 'Enregistrement');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!task) return;
    dialog.current?.close();
    setSaving(true);
    try {
      await store.api.remove(task.id, base.revision);
      store.forget(task.id);
      finish('deleted');
    } catch (err) {
      fail(err, 'Suppression');
    } finally {
      setSaving(false);
    }
  };

  const links = task ? descriptionLinks(fields.description) : [];
  return (
    <div className="prep-page tasks-page">
      {header(task ? 'Modifier une tâche' : 'Nouvelle tâche')}
      <form className="panel booking-form tasks-form" noValidate onSubmit={(e) => void submit(e)}>
        {error && (
          <div className="notice" role="alert">
            {error.text}{' '}
            {error.conflict && (
              <button
                type="button"
                // Relecture d'abord, puis recopie de la version relue dans les champs.
                onClick={() => void store.reload().then(() => setResync(true))}
              >
                Afficher la version actuelle
              </button>
            )}
          </div>
        )}
        {task && (
          <label className="prep-filter">
            <input
              type="checkbox"
              checked={fields.done}
              onChange={(e) => set({ done: e.target.checked })}
            />
            Tâche terminée
          </label>
        )}
        <label className="field">
          Intitulé (obligatoire)
          <input
            ref={titleInput}
            autoFocus={!task}
            autoComplete="off"
            maxLength={LIMITS.taskTitle}
            value={fields.title}
            aria-required="true"
            aria-invalid={titleError || undefined}
            aria-describedby={titleError ? 'task-title-error' : undefined}
            onChange={(e) => set({ title: e.target.value })}
          />
        </label>
        {titleError && (
          <p className="tasks-field-error" id="task-title-error" role="alert">
            L’intitulé est obligatoire.
          </p>
        )}
        <label className="field">
          Catégorie
          <select value={fields.categoryId} onChange={(e) => set({ categoryId: e.target.value })}>
            <option value="">{NO_CATEGORY}</option>
            {settings.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        {!settings.categories.length && (
          <p className="muted tasks-hint">
            Aucune catégorie : elles se créent dans Paramètres → Gestion des tâches.
          </p>
        )}
        <label className="field">
          Description (facultative)
          <textarea
            rows={4}
            maxLength={LIMITS.taskDescription}
            value={fields.description}
            onChange={(e) => set({ description: e.target.value })}
          />
        </label>
        {!!links.length && (
          <ul className="tasks-links" aria-label="Liens de la description">
            {links.map((url) => (
              <li key={url}>
                <a href={url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink size={15} aria-hidden="true" />
                  {new URL(url).host}
                </a>
              </li>
            ))}
          </ul>
        )}
        {task && (
          <p className="muted tasks-dates">
            Créée le {formatTaskDate(task.createdAt)}
            {task.completedAt ? ` · terminée le ${formatTaskDate(task.completedAt)}` : ''}
          </p>
        )}
        <div className="tasks-form-actions">
          {task && (
            <button
              type="button"
              className="prep-danger tasks-delete"
              disabled={saving}
              onClick={() => dialog.current?.showModal()}
            >
              <Trash2 size={16} aria-hidden="true" /> Supprimer
            </button>
          )}
          <button type="button" onClick={onBack}>
            Annuler
          </button>
          <button className="primary" disabled={saving}>
            {saving ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </div>
      </form>
      {task && (
        <dialog ref={dialog} className="prep-dialog" aria-labelledby="task-delete-title">
          <h2 id="task-delete-title">Supprimer la tâche ?</h2>
          <p>
            « {task.title} » sera définitivement supprimée
            {task.done ? ', même si elle est terminée' : ''}. Cette action est irréversible.
          </p>
          <div className="prep-dialog-actions">
            <button type="button" className="prep-danger" onClick={() => void remove()}>
              Supprimer définitivement
            </button>
            <button type="button" onClick={() => dialog.current?.close()}>
              Annuler
            </button>
          </div>
        </dialog>
      )}
    </div>
  );
}
