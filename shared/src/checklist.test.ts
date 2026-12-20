import { describe, expect, it } from 'vitest';
import {
  applyOperation,
  checklistErrors,
  checklistGroups,
  checklistProgress,
  createChecklist,
  EMPTY_TEMPLATE,
  groupKey,
  pickChecklist,
  pickTemplate,
  progressOf,
  type ReservationChecklist,
  templateErrors,
  validChecklistLabel,
  validTemplate,
  type ChecklistTemplate,
} from './checklist';
import { LIMITS } from './limits';

const T0 = '2026-12-20T08:00:00.000Z';
const T1 = '2026-12-20T09:00:00.000Z';

const template = (): ChecklistTemplate => ({
  enabled: true,
  categories: [
    { id: 'bath', name: 'Salle de bain et WC' },
    { id: 'rooms', name: 'Chambres' },
  ],
  tasks: [
    { id: 'm1', categoryId: 'bath', label: 'Nettoyer le lavabo' },
    { id: 'm2', categoryId: 'bath', label: 'Nettoyer la douche' },
    { id: 'm3', categoryId: 'rooms', label: 'Changer le linge de lit' },
    { id: 'm4', categoryId: null, label: 'Aérer l’hébergement' },
  ],
});
const ids = () => {
  let n = 0;
  return () => `id-${++n}`;
};
const checklist = (): ReservationChecklist => createChecklist(template(), 'r-1', T0, ids());

describe('modèle de la checklist (paramètres)', () => {
  it('accepte le modèle vide et désactivé par défaut', () => {
    expect(validTemplate(EMPTY_TEMPLATE)).toBe(true);
    expect(EMPTY_TEMPLATE.enabled).toBe(false);
    expect(validTemplate(template())).toBe(true);
  });

  it('refuse les modèles invalides avec leur motif', () => {
    expect(templateErrors(null)).toEqual(['Checklist par défaut absente']);
    expect(templateErrors({ ...template(), enabled: 'oui' })).toContain(
      'Checklist par défaut : activation invalide',
    );
    expect(templateErrors({ ...template(), categories: 'x' })).toContain(
      'Checklist par défaut : catégories absentes',
    );
    expect(templateErrors({ ...template(), tasks: undefined })).toContain(
      'Checklist par défaut : tâches absentes',
    );
    const blank = template();
    blank.tasks[0].label = '   ';
    expect(templateErrors(blank)).toEqual(['Checklist par défaut : tâche invalide']);
    const orphan = template();
    orphan.tasks[0].categoryId = 'inconnue';
    expect(validTemplate(orphan)).toBe(false);
    const twice = template();
    twice.tasks[1].id = 'm1';
    expect(templateErrors(twice)).toEqual(['Checklist par défaut : tâche en double']);
    const twoCats = template();
    twoCats.categories[1].id = 'bath';
    expect(templateErrors(twoCats)).toContain('Checklist par défaut : catégorie en double');
    const badCat = template();
    badCat.categories[0].name = '';
    expect(templateErrors(badCat)).toContain('Checklist par défaut : catégorie invalide');
  });

  it('applique les limites (catégories, tâches, libellés)', () => {
    const many = template();
    many.categories = Array.from({ length: LIMITS.checklistCategories + 1 }, (_, i) => ({
      id: 'c' + i,
      name: 'Catégorie ' + i,
    }));
    many.tasks = [];
    expect(templateErrors(many)[0]).toMatch(/catégories \(30 au plus\)/);
    const tasks = template();
    tasks.tasks = Array.from({ length: LIMITS.checklistTasks + 1 }, (_, i) => ({
      id: 't' + i,
      categoryId: null,
      label: 'Tâche ' + i,
    }));
    expect(templateErrors(tasks)[0]).toMatch(/tâches \(100 au plus\)/);
    expect(validChecklistLabel('x'.repeat(LIMITS.checklistLabel))).toBe(true);
    expect(validChecklistLabel('x'.repeat(LIMITS.checklistLabel + 1))).toBe(false);
    expect(validChecklistLabel(3)).toBe(false);
  });

  it('retire les champs inconnus', () => {
    const t = template() as ChecklistTemplate & { extra?: number };
    t.extra = 1;
    (t.tasks[0] as { color?: string }).color = 'red';
    expect(pickTemplate(t)).toEqual(template());
  });
});

describe('copie du modèle pour une réservation', () => {
  it('copie catégories, tâches, associations et ordre avec de nouveaux identifiants', () => {
    const c = checklist();
    expect(c).toMatchObject({
      reservationId: 'r-1',
      initializedAt: T0,
      updatedAt: T0,
      revision: 0,
    });
    expect(c.categories).toEqual([
      { id: 'id-1', name: 'Salle de bain et WC' },
      { id: 'id-2', name: 'Chambres' },
    ]);
    expect(c.tasks.map((t) => [t.label, t.categoryId, t.section, t.done, t.custom])).toEqual([
      ['Nettoyer le lavabo', 'id-1', 'general', false, false],
      ['Nettoyer la douche', 'id-1', 'general', false, false],
      ['Changer le linge de lit', 'id-2', 'general', false, false],
      ['Aérer l’hébergement', null, 'general', false, false],
    ]);
    expect(c.tasks.every((t) => !t.id.startsWith('m'))).toBe(true);
    expect(checklistErrors(c)).toEqual([]);
  });

  it('reste indépendante du modèle dans les deux sens', () => {
    const t = template();
    const a = createChecklist(t, 'A', T0, ids());
    t.tasks.push({ id: 'm5', categoryId: null, label: 'Nouvelle tâche' });
    t.categories[0].name = 'Renommée';
    expect(a.tasks).toHaveLength(4);
    expect(a.categories[0].name).toBe('Salle de bain et WC');
    const b = createChecklist(t, 'B', T0, ids());
    expect(b.tasks).toHaveLength(5);
    const r = applyOperation(a, { type: 'update', taskId: a.tasks[0].id, label: 'Modifiée' }, T1);
    expect(r.ok && r.checklist.tasks[0].label).toBe('Modifiée');
    expect(t.tasks[0].label).toBe('Nettoyer le lavabo');
  });

  it('valide une checklist et retire les champs inconnus', () => {
    expect(checklistErrors(null)).toEqual(['checklist invalide']);
    const c = checklist();
    const extra = { ...c, extra: 'x' } as ReservationChecklist;
    expect(pickChecklist(extra)).toEqual(checklist());
    expect(checklistErrors({ ...c, reservationId: '' })).toContain(
      'réservation de la checklist invalide',
    );
    expect(checklistErrors({ ...c, initializedAt: 'hier' })).toContain(
      'dates de la checklist invalides',
    );
    expect(checklistErrors({ ...c, revision: -1 })).toContain('révision de la checklist invalide');
    expect(checklistErrors({ ...c, tasks: null })).toContain('tâches de la checklist absentes');
    const bad = checklist();
    (bad.tasks[0] as { section: string }).section = 'autre';
    expect(checklistErrors(bad)).toEqual(['tâche de la checklist invalide']);
    const twice = checklist();
    twice.tasks[1].id = twice.tasks[0].id;
    expect(checklistErrors(twice)).toEqual(['tâche de la checklist en double']);
    const many = checklist();
    many.tasks = Array.from({ length: LIMITS.checklistTasks + 1 }, () => many.tasks[0]);
    expect(checklistErrors(many)[0]).toMatch(/100 au plus/);
  });
});

describe('progression et état', () => {
  it('suit les règles du cahier des charges (section 8)', () => {
    expect(progressOf(0, 0, false)).toEqual({
      total: 0,
      done: 0,
      remaining: 0,
      percent: 0,
      state: 'unset',
    });
    expect(progressOf(0, 0, true).state).toBe('none');
    expect(progressOf(12, 0, true).state).toBe('todo');
    expect(progressOf(12, 8, true)).toEqual({
      total: 12,
      done: 8,
      remaining: 4,
      percent: 67,
      state: 'progress',
    });
    expect(progressOf(12, 12, true)).toMatchObject({ percent: 100, state: 'ready' });
    expect(progressOf(3, 1, true).percent).toBe(33);
    expect(progressOf(8, 1, true).percent).toBe(13);
  });

  it('utilise le modèle avant initialisation, sans rien créer', () => {
    expect(checklistProgress(null, template())).toMatchObject({ total: 4, done: 0, state: 'todo' });
    expect(checklistProgress(undefined, EMPTY_TEMPLATE).state).toBe('unset');
    const c = checklist();
    c.tasks[0].done = true;
    expect(checklistProgress(c, EMPTY_TEMPLATE)).toMatchObject({ total: 4, done: 1 });
  });
});

describe('regroupements', () => {
  it('ordonne catégories, Tâches générales puis Tâches spécifiques, sans groupe vide', () => {
    let c = checklist();
    const r = applyOperation(
      c,
      { type: 'add', task: { id: 'x1', label: 'Lit bébé', categoryId: null, section: 'specific' } },
      T1,
    );
    if (!r.ok) throw Error('ajout refusé');
    c = r.checklist;
    expect(checklistGroups(c).map((g) => [g.name, g.tasks.length])).toEqual([
      ['Salle de bain et WC', 2],
      ['Chambres', 1],
      ['Tâches générales', 1],
      ['Tâches spécifiques', 1],
    ]);
    expect(checklistGroups({ categories: c.categories, tasks: [] })).toEqual([]);
    expect(checklistGroups({ categories: c.categories, tasks: [] }, true)).toHaveLength(4);
    expect(groupKey({ categoryId: null, section: 'specific' })).toBe('specific');
  });
});

describe('opérations ciblées', () => {
  it('coche et décoche avec la date de réalisation, révision incrémentée', () => {
    const c = checklist();
    const id = c.tasks[0].id;
    const a = applyOperation(c, { type: 'update', taskId: id, done: true }, T1);
    expect(a).toMatchObject({ ok: true, changed: true });
    if (!a.ok) return;
    expect(a.checklist.tasks[0]).toMatchObject({ done: true, completedAt: T1, updatedAt: T1 });
    expect(a.checklist).toMatchObject({ revision: 1, updatedAt: T1 });
    expect(c.tasks[0].done).toBe(false);
    const again = applyOperation(a.checklist, { type: 'update', taskId: id, done: true }, T1);
    expect(again).toMatchObject({ ok: true, changed: false });
    if (again.ok) expect(again.checklist.revision).toBe(1);
    const off = applyOperation(a.checklist, { type: 'update', taskId: id, done: false }, T1);
    expect(off.ok && off.checklist.tasks[0]).toMatchObject({ done: false, completedAt: null });
  });

  it('compose deux opérations sur des tâches différentes (deux appareils)', () => {
    const c = checklist();
    const a = applyOperation(c, { type: 'update', taskId: c.tasks[0].id, done: true }, T1);
    if (!a.ok) throw Error();
    const b = applyOperation(
      a.checklist,
      { type: 'update', taskId: c.tasks[2].id, done: true },
      T1,
    );
    if (!b.ok) throw Error();
    expect(b.checklist.tasks.filter((t) => t.done).map((t) => t.label)).toEqual([
      'Nettoyer le lavabo',
      'Changer le linge de lit',
    ]);
  });

  it('ajoute une tâche spécifique, sans doublon en cas de nouvel essai', () => {
    const c = checklist();
    const op = {
      type: 'add' as const,
      task: {
        id: 'x1',
        label: '  Installer le lit bébé ',
        categoryId: null,
        section: 'specific' as const,
      },
    };
    const a = applyOperation(c, op, T1);
    if (!a.ok) throw Error();
    expect(a.checklist.tasks.at(-1)).toMatchObject({
      id: 'x1',
      label: 'Installer le lit bébé',
      custom: true,
      done: false,
      section: 'specific',
    });
    const retry = applyOperation(a.checklist, op, T1);
    expect(retry).toMatchObject({ ok: true, changed: false });
    if (retry.ok) expect(retry.checklist.tasks).toHaveLength(5);
  });

  it('range une tâche ajoutée à la fin de sa catégorie', () => {
    const c = checklist();
    const a = applyOperation(
      c,
      {
        type: 'add',
        task: {
          id: 'x2',
          label: 'Sèche-cheveux',
          categoryId: c.categories[0].id,
          section: 'general',
        },
      },
      T1,
    );
    if (!a.ok) throw Error();
    expect(a.checklist.tasks.map((t) => t.label).slice(0, 3)).toEqual([
      'Nettoyer le lavabo',
      'Nettoyer la douche',
      'Sèche-cheveux',
    ]);
  });

  it('refuse un ajout invalide ou au-delà de la limite', () => {
    const c = checklist();
    const task = { id: 'x', label: 'ok', categoryId: null, section: 'specific' as const };
    expect(applyOperation(c, { type: 'add', task: { ...task, label: ' ' } }, T1)).toEqual({
      ok: false,
      reason: 'invalid',
    });
    expect(applyOperation(c, { type: 'add', task: { ...task, categoryId: 'zzz' } }, T1)).toEqual({
      ok: false,
      reason: 'invalid',
    });
    const full = checklist();
    full.tasks = Array.from({ length: LIMITS.checklistTasks }, (_, i) => ({
      ...full.tasks[0],
      id: 't' + i,
    }));
    expect(applyOperation(full, { type: 'add', task }, T1)).toEqual({ ok: false, reason: 'limit' });
  });

  it('modifie le libellé, change de catégorie et déplace', () => {
    const c = checklist();
    const [lavabo, douche, linge, aerer] = c.tasks;
    const renamed = applyOperation(c, { type: 'update', taskId: lavabo.id, label: ' Lavabo ' }, T1);
    expect(renamed.ok && renamed.checklist.tasks[0].label).toBe('Lavabo');
    const moved = applyOperation(
      c,
      { type: 'update', taskId: aerer.id, categoryId: c.categories[1].id },
      T1,
    );
    if (!moved.ok) throw Error();
    expect(checklistGroups(moved.checklist).map((g) => g.tasks.map((t) => t.label))).toEqual([
      ['Nettoyer le lavabo', 'Nettoyer la douche'],
      ['Changer le linge de lit', 'Aérer l’hébergement'],
    ]);
    const up = applyOperation(
      c,
      { type: 'update', taskId: douche.id, beforeTaskId: lavabo.id },
      T1,
    );
    expect(up.ok && up.checklist.tasks.map((t) => t.label).slice(0, 2)).toEqual([
      'Nettoyer la douche',
      'Nettoyer le lavabo',
    ]);
    const down = applyOperation(c, { type: 'update', taskId: lavabo.id, beforeTaskId: null }, T1);
    expect(down.ok && down.checklist.tasks.map((t) => t.label).slice(0, 2)).toEqual([
      'Nettoyer la douche',
      'Nettoyer le lavabo',
    ]);
    const toSpecific = applyOperation(
      c,
      { type: 'update', taskId: linge.id, categoryId: null, section: 'specific' },
      T1,
    );
    expect(toSpecific.ok && checklistGroups(toSpecific.checklist).at(-1)?.name).toBe(
      'Tâches spécifiques',
    );
    const nowhere = applyOperation(
      c,
      { type: 'update', taskId: douche.id, beforeTaskId: lavabo.id },
      T1,
    );
    expect(nowhere.ok && nowhere.changed).toBe(true);
    const same = applyOperation(
      c,
      { type: 'update', taskId: douche.id, beforeTaskId: aerer.id },
      T1,
    );
    expect(same).toMatchObject({ ok: true, changed: false });
  });

  it('signale une tâche absente ou une modification invalide', () => {
    const c = checklist();
    expect(applyOperation(c, { type: 'update', taskId: 'absente', done: true }, T1)).toEqual({
      ok: false,
      reason: 'not-found',
    });
    expect(applyOperation(c, { type: 'update', taskId: c.tasks[0].id, label: '' }, T1)).toEqual({
      ok: false,
      reason: 'invalid',
    });
    expect(
      applyOperation(c, { type: 'update', taskId: c.tasks[0].id, categoryId: 'zzz' }, T1),
    ).toEqual({ ok: false, reason: 'invalid' });
    expect(applyOperation(c, { type: 'update', taskId: c.tasks[0].id }, T1)).toMatchObject({
      ok: true,
      changed: false,
    });
  });

  it('supprime une tâche, sans effet si elle est déjà supprimée', () => {
    const c = checklist();
    const id = c.tasks[1].id;
    const a = applyOperation(c, { type: 'delete', taskId: id }, T1);
    expect(a.ok && a.checklist.tasks.map((t) => t.id)).not.toContain(id);
    if (!a.ok) return;
    expect(applyOperation(a.checklist, { type: 'delete', taskId: id }, T1)).toMatchObject({
      ok: true,
      changed: false,
    });
  });
});
