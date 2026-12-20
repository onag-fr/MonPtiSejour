import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical, Pencil, Plus, Trash2 } from 'lucide-react';
import { newId } from '@monptisejour/shared/ids';
import { LIMITS } from '@monptisejour/shared/limits';
import type { TaskSettings } from '@monptisejour/shared/tasks';
import { useTasks } from '../../app/TasksContext';
import { AddInline, InlineEdit, MoveMenu, usePointerHandle } from '../../components/checklistUi';
import { moveCategory } from '../../taskCategories';
import type { RubricProps } from './types';

/**
 * Rubrique « Gestion des tâches » (V0.9.3.0, maquette 4 validée) : activation (désactivée par
 * défaut, T6) et catégories, enregistrées par « Enregistrer » avec les autres rubriques (T2).
 * Ajout rapide, renommage sur place, réorganisation par la poignée ⠿ (glisser à la souris, appui
 * long au toucher, ou menu Monter / Descendre). Suppression d'une catégorie utilisée : ses tâches
 * sont conservées et classées « Sans catégorie » (T3). Briques communes avec la préparation (T13),
 * données indépendantes.
 */
export function TasksSettings({ s, change }: RubricProps) {
  const t = s.tasks;
  const set = (next: TaskSettings) => change('tasks', next);
  const store = useTasks();
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (deleting) dialog.current?.showModal();
  }, [deleting]);

  const rowAt = (x: number, y: number) =>
    document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-category]')?.dataset.category ??
    null;
  const handleProps = usePointerHandle<string>({
    onTap: (id) => setMenu((m) => (m === id ? null : id)),
    onStart: (id) => {
      setMenu(null);
      setDrag(id);
    },
    onMove: (x, y) => setOver(rowAt(x, y)),
    onDrop: (x, y, id) => {
      const target = rowAt(x, y);
      setDrag(null);
      setOver(null);
      if (target && target !== id) set(moveCategory(t, id, target));
    },
    onCancel: () => {
      setDrag(null);
      setOver(null);
    },
  });

  /** Tâches enregistrées rattachées à une catégorie (avertissement de suppression). */
  const usedBy = (id: string) => store.tasks.filter((x) => x.categoryId === id).length;
  const deletingCategory = t.categories.find((c) => c.id === deleting);
  const deletingCount = deleting ? usedBy(deleting) : 0;
  const remove = (id: string) => set({ ...t, categories: t.categories.filter((c) => c.id !== id) });

  return (
    <>
      <p className="muted">Personnalisez la gestion des tâches de votre hébergement.</p>
      <div className="prep-switch-row">
        <div>
          <label htmlFor="tasks-enabled">Activer la gestion des tâches</label>
          <p className="muted">
            Notez les achats, réparations, travaux et autres actions à réaliser dans l’hébergement,
            sans lien avec les réservations.
          </p>
        </div>
        <input
          id="tasks-enabled"
          type="checkbox"
          role="switch"
          className="prep-switch"
          checked={t.enabled}
          onChange={(e) => set({ ...t, enabled: e.target.checked })}
        />
      </div>
      {!t.enabled && (
        <p className="muted">
          Désactivée : le menu Tâches et la synthèse du tableau de bord sont masqués. Les tâches
          déjà saisies sont conservées et réapparaissent à la réactivation ; les catégories restent
          modifiables.
        </p>
      )}
      <div className="prep-template-head">
        <h3>Catégories</h3>
        {t.categories.length < LIMITS.taskCategories && (
          <button type="button" className="prep-link-btn" onClick={() => setAdding(true)}>
            <Plus size={16} aria-hidden="true" />
            Ajouter
          </button>
        )}
      </div>
      {!t.categories.length && !adding ? (
        <div className="prep-empty">
          <p>
            Aucune catégorie. Les tâches peuvent être créées sans catégorie ; ajoutez des catégories
            pour les regrouper.
          </p>
          <div className="bar">
            <button type="button" className="prep-outline" onClick={() => setAdding(true)}>
              <Plus size={18} aria-hidden="true" />
              Ajouter une catégorie
            </button>
          </div>
        </div>
      ) : (
        <>
          <section className="prep-cat tasks-cat-list">
            {t.categories.map((c, i) => (
              <div
                key={c.id}
                className={
                  'prep-tpl-row' +
                  (drag === c.id ? ' dragging' : '') +
                  (over === c.id && drag && drag !== c.id ? ' drop-before' : '')
                }
                data-category={c.id}
                style={{ position: 'relative' }}
              >
                {renaming === c.id ? (
                  <InlineEdit
                    value={c.name}
                    label="Nom de la catégorie"
                    maxLength={LIMITS.taskTitle}
                    onCancel={() => setRenaming(null)}
                    onSave={(name) => {
                      setRenaming(null);
                      set({
                        ...t,
                        categories: t.categories.map((x) => (x.id === c.id ? { ...x, name } : x)),
                      });
                    }}
                  />
                ) : (
                  <>
                    <button
                      type="button"
                      className="prep-icon-btn prep-handle"
                      aria-haspopup="menu"
                      aria-expanded={menu === c.id}
                      aria-label={`Déplacer « ${c.name} »`}
                      title="Glisser pour déplacer, ou toucher pour les options"
                      {...handleProps(c.id)}
                    >
                      <GripVertical size={18} aria-hidden="true" />
                    </button>
                    <span className="prep-tpl-label">{c.name}</span>
                    <button
                      type="button"
                      className="prep-icon-btn"
                      aria-label={`Renommer « ${c.name} »`}
                      onClick={() => setRenaming(c.id)}
                    >
                      <Pencil size={18} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="prep-icon-btn"
                      aria-label={`Supprimer « ${c.name} »`}
                      onClick={() => {
                        setMenu(null);
                        if (usedBy(c.id)) setDeleting(c.id);
                        else if (confirm(`Supprimer la catégorie « ${c.name} » ?`)) remove(c.id);
                      }}
                    >
                      <Trash2 size={18} aria-hidden="true" />
                    </button>
                  </>
                )}
                {menu === c.id && (
                  <MoveMenu
                    onClose={() => setMenu(null)}
                    items={[
                      ...(i > 0
                        ? [
                            {
                              label: 'Monter',
                              Icon: ArrowUp,
                              run: () => set(moveCategory(t, c.id, -1)),
                            },
                          ]
                        : []),
                      ...(i < t.categories.length - 1
                        ? [
                            {
                              label: 'Descendre',
                              Icon: ArrowDown,
                              run: () => set(moveCategory(t, c.id, 1)),
                            },
                          ]
                        : []),
                    ]}
                  />
                )}
              </div>
            ))}
            {adding && (
              <AddInline
                placeholder="Nom de la catégorie"
                maxLength={LIMITS.taskTitle}
                onClose={() => setAdding(false)}
                onAdd={(name) => {
                  set({ ...t, categories: [...t.categories, { id: newId(), name }] });
                  if (t.categories.length + 1 >= LIMITS.taskCategories) setAdding(false);
                }}
              />
            )}
          </section>
          <p className="muted">
            Les tâches sans catégorie apparaissent dans « Sans catégorie », toujours en dernier.
          </p>
        </>
      )}
      {t.categories.length >= LIMITS.taskCategories && (
        <p className="muted">Nombre maximal de catégories atteint ({LIMITS.taskCategories}).</p>
      )}
      <dialog
        ref={dialog}
        className="prep-dialog"
        aria-labelledby="tasks-cd-title"
        onClose={() => setDeleting(null)}
      >
        {deletingCategory && (
          <>
            <h2 id="tasks-cd-title">Supprimer la catégorie ?</h2>
            <p>
              La catégorie « {deletingCategory.name} » contient {deletingCount}{' '}
              {deletingCount > 1 ? 'tâches' : 'tâche'}.{' '}
              {deletingCount > 1
                ? 'Elles seront conservées et classées'
                : 'Elle sera conservée et classée'}{' '}
              dans « Sans catégorie » à l’enregistrement.
            </p>
            <div className="prep-dialog-actions">
              <button
                type="button"
                className="primary"
                onClick={() => {
                  remove(deletingCategory.id);
                  dialog.current?.close();
                }}
              >
                Supprimer la catégorie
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
