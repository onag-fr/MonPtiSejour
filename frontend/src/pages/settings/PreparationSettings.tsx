import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, FolderInput, GripVertical, Pencil, Plus, Trash2 } from 'lucide-react';
import type { ChecklistTemplate, TemplateTask } from '@monptisejour/shared/checklist';
import { newId } from '@monptisejour/shared/ids';
import { LIMITS } from '@monptisejour/shared/limits';
import { AddInline, InlineEdit, MoveMenu, usePointerHandle } from '../../components/checklistUi';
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
} from '../../preparationTemplate';
import type { RubricProps } from './types';

/** Clé d'ajout : catégorie, ou tâche sans catégorie. */
const NONE = '__none';

type Drag = { type: 'cat' | 'task'; id: string };
type Target =
  | { beforeTaskId: string }
  | { categoryId: string | null }
  | { beforeCategoryId: string };

/**
 * Rubrique « Préparation de l'hébergement » (V0.9.2.0, maquette 1 validée) : activation et
 * checklist par défaut, enregistrées par « Enregistrer » avec les autres rubriques (P4). Glisser-
 * déposer par la poignée ⠿ (souris, ou appui long au toucher, P5) ; alternative accessible : menu
 * de la poignée (monter, descendre, déplacer vers une catégorie).
 */
export function PreparationSettings({ s, change }: RubricProps) {
  const t = s.preparation;
  const set = (next: ChecklistTemplate) => change('preparation', next);
  const [adding, setAdding] = useState<string | null>(null);
  const [addingCategory, setAddingCategory] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (deleting) dialog.current?.showModal();
  }, [deleting]);

  /** Cible sous le pointeur : ligne de tâche, en-tête de catégorie ou zone d'ajout. */
  const targetAt = (x: number, y: number, d: Drag): { key: string; target: Target } | null => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-row], [data-dropzone]');
    if (!el) return null;
    if (d.type === 'cat') {
      const id = el.closest<HTMLElement>('[data-cat]')?.dataset.cat;
      return id ? { key: 'cat:' + id, target: { beforeCategoryId: id } } : null;
    }
    if (el.dataset.dropzone !== undefined) {
      const c = el.dataset.dropzone;
      return { key: 'zone:' + c, target: { categoryId: c === NONE ? null : c } };
    }
    if (el.dataset.row === 'cat')
      return { key: 'zone:' + el.dataset.id, target: { categoryId: el.dataset.id ?? null } };
    return { key: 'task:' + el.dataset.id, target: { beforeTaskId: el.dataset.id ?? '' } };
  };
  const handleProps = usePointerHandle<Drag>({
    // Simple clic : menu de la poignée.
    onTap: (d) => setMenu((m) => (m === d.id ? null : d.id)),
    onStart: (d) => {
      setMenu(null);
      setDrag(d);
    },
    onMove: (x, y, d) => setOver(targetAt(x, y, d)?.key ?? null),
    onDrop: (x, y, d) => {
      const found = targetAt(x, y, d);
      setDrag(null);
      setOver(null);
      if (!found) return;
      const { target } = found;
      if ('beforeCategoryId' in target) set(dropCategory(t, d.id, target.beforeCategoryId));
      else set(dropTask(t, d.id, target));
    },
    onCancel: () => {
      setDrag(null);
      setOver(null);
    },
  });

  const handle = (d: Drag, name: string) => (
    <button
      type="button"
      className="prep-icon-btn prep-handle"
      aria-haspopup="menu"
      aria-expanded={menu === d.id}
      aria-label={`Déplacer « ${name} »`}
      title="Glisser pour déplacer, ou toucher pour les options"
      {...handleProps(d)}
    >
      <GripVertical size={18} aria-hidden="true" />
    </button>
  );

  const moveMenu = (d: Drag, task?: TemplateTask) => (
    <MoveMenu
      onClose={() => setMenu(null)}
      items={[
        {
          label: 'Monter',
          Icon: ArrowUp,
          run: () => set(d.type === 'cat' ? moveCategory(t, d.id, -1) : moveTask(t, d.id, -1)),
        },
        {
          label: 'Descendre',
          Icon: ArrowDown,
          run: () => set(d.type === 'cat' ? moveCategory(t, d.id, 1) : moveTask(t, d.id, 1)),
        },
        ...(task
          ? [
              ...t.categories
                .filter((c) => c.id !== task.categoryId)
                .map((c) => ({
                  label: `Vers « ${c.name} »`,
                  Icon: FolderInput,
                  run: () => set(dropTask(t, task.id, { categoryId: c.id })),
                })),
              ...(task.categoryId !== null
                ? [
                    {
                      label: 'Sans catégorie',
                      Icon: FolderInput,
                      run: () => set(dropTask(t, task.id, { categoryId: null })),
                    },
                  ]
                : []),
            ]
          : []),
      ]}
    />
  );

  const row = (type: 'cat' | 'task', id: string, text: string, task?: TemplateTask) => {
    const d: Drag = { type, id };
    const key = type === 'cat' ? 'zone:' + id : 'task:' + id;
    return (
      <div
        className={
          'prep-tpl-row' +
          (type === 'cat' ? ' cat-row' : '') +
          (drag?.id === id ? ' dragging' : '') +
          (over === key && drag?.type === 'task' ? ' drop-before' : '')
        }
        data-row={type}
        data-id={id}
        style={{ position: 'relative' }}
      >
        {handle(d, text)}
        {renaming === id ? (
          <InlineEdit
            value={text}
            label={type === 'cat' ? 'Nom de la catégorie' : 'Libellé de la tâche'}
            onCancel={() => setRenaming(null)}
            onSave={(v) => {
              setRenaming(null);
              set(rename(t, id, v));
            }}
          />
        ) : (
          <>
            <span className="prep-tpl-label">{text}</span>
            <button
              type="button"
              className="prep-icon-btn"
              aria-label={`Modifier « ${text} »`}
              onClick={() => setRenaming(id)}
            >
              <Pencil size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="prep-icon-btn"
              aria-label={`Supprimer « ${text} »`}
              onClick={() => {
                if (type === 'task') {
                  if (
                    confirm(
                      `Supprimer la tâche « ${text} » de la checklist par défaut ?\n\nLes checklists déjà créées pour des réservations ne sont pas modifiées.`,
                    )
                  )
                    set(removeTask(t, id));
                } else if (!t.tasks.some((x) => x.categoryId === id)) {
                  if (confirm(`Supprimer la catégorie « ${text} » ?`))
                    set(removeCategory(t, id, true));
                } else setDeleting(id);
              }}
            >
              <Trash2 size={18} aria-hidden="true" />
            </button>
          </>
        )}
        {menu === id && moveMenu(d, task)}
      </div>
    );
  };

  const addRow = (category: string | null) => {
    const key = category ?? NONE;
    if (adding === key)
      return (
        <AddInline
          onClose={() => setAdding(null)}
          onAdd={(label) => set(addTask(t, newId(), category, label))}
        />
      );
    return (
      <div className="prep-tpl-add" data-dropzone={key}>
        <button type="button" className="prep-link-btn" onClick={() => setAdding(key)}>
          <Plus size={16} aria-hidden="true" />
          {category ? 'Ajouter une tâche' : 'Ajouter une tâche sans catégorie'}
        </button>
      </div>
    );
  };

  const loose = t.tasks.filter((x) => x.categoryId === null);
  const deletingCategory = t.categories.find((c) => c.id === deleting);
  const deletingCount = t.tasks.filter((x) => x.categoryId === deleting).length;
  const empty = !t.categories.length && !t.tasks.length && adding === null && !addingCategory;

  return (
    <>
      <p className="muted">Personnalisez les tâches à réaliser avant l’arrivée de vos voyageurs.</p>
      <div className="prep-switch-row">
        <div>
          <label htmlFor="prep-enabled">Activer la préparation de l’hébergement</label>
          <p className="muted">
            Gérez les tâches à réaliser avant l’arrivée de vos voyageurs grâce à une checklist
            personnalisable associée à chaque réservation.
          </p>
        </div>
        <input
          id="prep-enabled"
          type="checkbox"
          role="switch"
          className="prep-switch"
          checked={t.enabled}
          onChange={(e) => set({ ...t, enabled: e.target.checked })}
        />
      </div>
      {!t.enabled && (
        <p className="muted">
          Désactivée : aucune checklist ni aucun indicateur n’est affiché. Les données déjà saisies
          sont conservées et réapparaissent à la réactivation ; la checklist par défaut reste
          modifiable.
        </p>
      )}
      <div className="prep-template">
        <div className="prep-template-head">
          <h3>Checklist par défaut</h3>
          {t.categories.length < LIMITS.checklistCategories && (
            <button type="button" className="prep-link-btn" onClick={() => setAddingCategory(true)}>
              <Plus size={16} aria-hidden="true" />
              Catégorie
            </button>
          )}
        </div>
        {empty ? (
          <div className="prep-empty">
            <p>
              Votre checklist de préparation est vide. Ajoutez vos premières tâches pour organiser
              la préparation de votre hébergement.
            </p>
            <div className="bar">
              <button
                type="button"
                className="prep-outline"
                onClick={() => setAddingCategory(true)}
              >
                <Plus size={18} aria-hidden="true" />
                Ajouter une catégorie
              </button>
              <button type="button" className="prep-outline" onClick={() => setAdding(NONE)}>
                <Plus size={18} aria-hidden="true" />
                Ajouter une tâche
              </button>
            </div>
          </div>
        ) : (
          <>
            {t.categories.map((c) => (
              <section
                key={c.id}
                className={'prep-cat' + (over === 'cat:' + c.id ? ' drop-before' : '')}
                data-cat={c.id}
              >
                {row('cat', c.id, c.name)}
                {t.tasks
                  .filter((x) => x.categoryId === c.id)
                  .map((x) => (
                    <div key={x.id}>{row('task', x.id, x.label, x)}</div>
                  ))}
                {addRow(c.id)}
              </section>
            ))}
            {(!!loose.length || adding === NONE) && (
              <section className="prep-cat" data-cat="">
                <div className="prep-tpl-row cat-row" data-dropzone={NONE}>
                  <span className="prep-tpl-label prep-tpl-uncat">Tâches sans catégorie</span>
                </div>
                {loose.map((x) => (
                  <div key={x.id}>{row('task', x.id, x.label, x)}</div>
                ))}
                {adding === NONE && addRow(null)}
              </section>
            )}
          </>
        )}
        {addingCategory && (
          <section className="prep-cat">
            <AddInline
              placeholder="Nom de la catégorie"
              onClose={() => setAddingCategory(false)}
              onAdd={(name) => {
                set(addCategory(t, newId(), name));
                setAddingCategory(false);
              }}
            />
          </section>
        )}
        {!empty && adding !== NONE && t.tasks.length < LIMITS.checklistTasks && (
          <div className="prep-uncat">{addRow(null)}</div>
        )}
        {t.tasks.length >= LIMITS.checklistTasks && (
          <p className="muted">Nombre maximal de tâches atteint ({LIMITS.checklistTasks}).</p>
        )}
      </div>
      <dialog
        ref={dialog}
        className="prep-dialog"
        aria-labelledby="prep-dc-title"
        onClose={() => setDeleting(null)}
      >
        {deletingCategory && (
          <>
            <h2 id="prep-dc-title">Supprimer la catégorie ?</h2>
            <p>
              La catégorie « {deletingCategory.name} » contient {deletingCount}{' '}
              {deletingCount > 1 ? 'tâches' : 'tâche'}. Les checklists déjà créées pour des
              réservations ne sont pas modifiées.
            </p>
            <div className="prep-dialog-actions">
              <button
                type="button"
                className="primary"
                onClick={() => {
                  set(removeCategory(t, deletingCategory.id, true));
                  dialog.current?.close();
                }}
              >
                Conserver les tâches sans catégorie
              </button>
              <button
                type="button"
                className="prep-danger"
                onClick={() => {
                  set(removeCategory(t, deletingCategory.id, false));
                  dialog.current?.close();
                }}
              >
                Supprimer la catégorie et ses tâches
              </button>
              <button type="button" onClick={() => dialog.current?.close()}>
                Annuler
              </button>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
