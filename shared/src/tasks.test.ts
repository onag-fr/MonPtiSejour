import { describe, expect, it } from 'vitest';
import { LIMITS } from './limits';
import {
  badgeText,
  categoryOf,
  cleanInput,
  compareTasks,
  DEFAULT_TASK_VIEW,
  descriptionLinks,
  editTask,
  filterTasks,
  inputError,
  isDefaultSearch,
  latestOpen,
  matchesQuery,
  newTask,
  normalizeTask,
  openLabel,
  pickTask,
  pickTaskSettings,
  sameInput,
  sameSignature,
  searchable,
  setDone,
  type Task,
  type TaskSettings,
  taskCounts,
  taskErrors,
  taskGroups,
  taskSettingsErrors,
  tasksSignature,
  validTaskSettings,
} from './tasks';

const settings: TaskSettings = {
  enabled: true,
  categories: [
    { id: 'achats', name: 'Achats' },
    { id: 'entretien', name: 'Entretien et réparations' },
  ],
};
const task = (id: string, over: Partial<Task> = {}): Task => ({
  id,
  categoryId: null,
  title: 'Tâche ' + id,
  description: null,
  done: false,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
  completedAt: null,
  revision: 1,
  ...over,
});

describe('paramètres de la gestion des tâches', () => {
  it('acceptent des paramètres valides et refusent les anomalies', () => {
    expect(validTaskSettings(settings)).toBe(true);
    expect(validTaskSettings({ enabled: false, categories: [] })).toBe(true);
    expect(taskSettingsErrors(null)).toEqual(['Gestion des tâches : paramètres absents']);
    expect(taskSettingsErrors({ enabled: 'oui', categories: [] })).toContain(
      'Gestion des tâches : activation invalide',
    );
    expect(taskSettingsErrors({ enabled: true })).toContain(
      'Gestion des tâches : catégories absentes',
    );
    expect(taskSettingsErrors({ enabled: true, categories: [{ id: 'a', name: ' ' }] })).toContain(
      'Gestion des tâches : catégorie invalide',
    );
    expect(
      taskSettingsErrors({
        enabled: true,
        categories: [
          { id: 'a', name: 'A' },
          { id: 'a', name: 'B' },
        ],
      }),
    ).toContain('Gestion des tâches : catégorie en double');
    const many = Array.from({ length: LIMITS.taskCategories + 1 }, (_, i) => ({
      id: 'c' + i,
      name: 'C' + i,
    }));
    expect(taskSettingsErrors({ enabled: true, categories: many })[0]).toMatch(/31 catégories/);
  });

  it('ne conservent que les champs connus', () => {
    const extra = { ...settings, couleur: 'rouge', categories: [{ id: 'a', name: 'A', x: 1 }] };
    expect(pickTaskSettings(extra as unknown as TaskSettings)).toEqual({
      enabled: true,
      categories: [{ id: 'a', name: 'A' }],
    });
  });
});

describe('validation d’une tâche', () => {
  it('accepte une tâche à réaliser et une tâche terminée', () => {
    expect(taskErrors(task('a'))).toEqual([]);
    expect(taskErrors(task('b', { done: true, completedAt: '2026-12-02T10:00:00.000Z' }))).toEqual(
      [],
    );
  });

  it('refuse les incohérences et ne connaît ni priorité ni échéance', () => {
    expect(taskErrors(42)).toEqual(['tâche invalide']);
    expect(taskErrors(task('a', { done: true }))).toContain(
      'état et date de réalisation incohérents',
    );
    expect(taskErrors(task('a', { completedAt: '2026-12-02T10:00:00.000Z' }))).toContain(
      'état et date de réalisation incohérents',
    );
    expect(taskErrors(task('', { title: ' ', revision: 0 }))).toEqual(
      expect.arrayContaining(['identifiant invalide', 'intitulé invalide', 'révision invalide']),
    );
    expect(taskErrors(task('a', { description: '' }))).toContain('description invalide');
    expect(taskErrors(task('a', { createdAt: 'hier' }))).toContain('dates invalides');
    expect(taskErrors(task('a', { completedAt: 'hier' as never, done: true }))).toContain(
      'date de réalisation invalide',
    );
    expect(taskErrors({ ...task('a'), done: 'oui' })).toContain('état invalide');
    expect(taskErrors({ ...task('a'), categoryId: 3 })).toContain('catégorie invalide');
    const picked = pickTask({ ...task('a'), priority: 'haute', dueDate: '2027-01-01' } as Task);
    expect(Object.keys(picked).sort()).toEqual(
      [
        'categoryId',
        'completedAt',
        'createdAt',
        'description',
        'done',
        'id',
        'revision',
        'title',
        'updatedAt',
      ].sort(),
    );
  });
});

describe('catégories supprimées (réaffectation logique)', () => {
  it('valent « Sans catégorie »', () => {
    expect(categoryOf({ categoryId: 'achats' }, settings)).toBe('achats');
    expect(categoryOf({ categoryId: 'supprimee' }, settings)).toBeNull();
    const t = task('a', { categoryId: 'supprimee' });
    expect(normalizeTask(t, settings).categoryId).toBeNull();
    const kept = task('b', { categoryId: 'achats' });
    expect(normalizeTask(kept, settings)).toBe(kept);
  });
});

describe('recherche, filtres, tri et groupes', () => {
  const list = [
    task('1', {
      title: 'Réparer la serrure',
      categoryId: 'entretien',
      createdAt: '2026-12-03T10:00:00.000Z',
    }),
    task('2', {
      title: 'Acheter un thermomètre',
      description: 'Modèle Wi-Fi, consultable à DISTANCE',
      categoryId: 'achats',
      createdAt: '2026-12-05T10:00:00.000Z',
    }),
    task('3', {
      title: 'Finaliser la décoration',
      createdAt: '2026-12-04T10:00:00.000Z',
    }),
    task('4', {
      title: 'Remplacer l’ampoule',
      categoryId: 'entretien',
      done: true,
      completedAt: '2026-12-06T10:00:00.000Z',
    }),
    task('5', {
      title: 'Renouveler l’assurance',
      categoryId: 'supprimee',
      done: true,
      completedAt: '2026-12-07T10:00:00.000Z',
    }),
  ];

  it('recherche sans tenir compte de la casse ni des accents, dans la description', () => {
    expect(searchable('  Décoration   DE la  Chambre ')).toBe('decoration de la chambre');
    expect(matchesQuery(list[2], 'DECORATION')).toBe(true);
    expect(matchesQuery(list[1], 'distance')).toBe(true);
    expect(matchesQuery(list[1], 'serrure')).toBe(false);
    expect(matchesQuery(list[0], '   ')).toBe(true);
  });

  it('combine état, recherche et catégorie', () => {
    const ids = (v: Partial<typeof DEFAULT_TASK_VIEW>) =>
      filterTasks(list, { ...DEFAULT_TASK_VIEW, ...v }, settings).map((t) => t.id);
    expect(ids({})).toEqual(['1', '2', '3']);
    expect(ids({ filter: 'done' })).toEqual(['4', '5']);
    expect(ids({ filter: 'all' })).toHaveLength(5);
    expect(ids({ filter: 'all', category: 'none' })).toEqual(['3', '5']);
    expect(ids({ filter: 'all', category: 'entretien' })).toEqual(['1', '4']);
    expect(ids({ filter: 'all', category: 'entretien', query: 'ampoule' })).toEqual(['4']);
    expect(isDefaultSearch(DEFAULT_TASK_VIEW)).toBe(true);
    expect(isDefaultSearch({ ...DEFAULT_TASK_VIEW, query: 'x' })).toBe(false);
    expect(isDefaultSearch({ ...DEFAULT_TASK_VIEW, category: 'none' })).toBe(false);
  });

  it('trie les tâches à réaliser par création décroissante, puis les terminées par réalisation', () => {
    expect([...list].sort(compareTasks).map((t) => t.id)).toEqual(['2', '3', '1', '5', '4']);
    const same = [task('b'), task('a')];
    expect(same.sort(compareTasks).map((t) => t.id)).toEqual(['a', 'b']);
    const doneTie = [
      task('d', { done: true, completedAt: '2026-12-01T00:00:00.000Z' }),
      task('c', { done: true, completedAt: '2026-12-01T00:00:00.000Z' }),
    ];
    expect(doneTie.sort(compareTasks).map((t) => t.id)).toEqual(['c', 'd']);
  });

  it('groupe par catégorie dans l’ordre configuré, « Sans catégorie » en dernier, sans groupe vide', () => {
    const g = taskGroups(list, settings);
    expect(g.map((x) => x.name)).toEqual(['Achats', 'Entretien et réparations', 'Sans catégorie']);
    expect(g[1].tasks.map((t) => t.id)).toEqual(['1', '4']);
    expect(g[2].tasks.map((t) => t.id)).toEqual(['3', '5']);
    expect(taskGroups([list[2]], settings).map((x) => x.key)).toEqual(['none']);
  });

  it('compte indépendamment des filtres et choisit les trois plus récentes à réaliser', () => {
    expect(taskCounts(list)).toEqual({ open: 3, done: 2 });
    expect(latestOpen(list).map((t) => t.id)).toEqual(['2', '3', '1']);
    expect(latestOpen(list, 1).map((t) => t.id)).toEqual(['2']);
  });
});

describe('badge du menu (T17)', () => {
  it('disparaît à zéro, donne le nombre exact jusqu’à 99, puis « 99+ »', () => {
    expect(badgeText(0)).toBeNull();
    expect(badgeText(-1)).toBeNull();
    expect(badgeText(1)).toBe('1');
    expect(badgeText(99)).toBe('99');
    expect(badgeText(100)).toBe('99+');
    expect(openLabel(1)).toBe('1 tâche à réaliser');
    expect(openLabel(120)).toBe('120 tâches à réaliser');
  });
});

describe('empreinte des tâches (T17-c)', () => {
  const base = [task('a'), task('b', { categoryId: 'achats' })];
  const sig = tasksSignature(base);

  it('est identique pour un même état, quel que soit l’ordre', () => {
    expect(sameSignature(sig, tasksSignature([...base].reverse()))).toBe(true);
    expect(sig).toMatchObject({ open: 2, total: 2 });
    expect(sig.hash).toMatch(/^[0-9a-f]{8}$/);
    expect(tasksSignature([]).total).toBe(0);
  });

  it('change à chaque création, modification, coche, réouverture et suppression', () => {
    const now = '2026-12-02T10:00:00.000Z';
    const variants = [
      [...base, task('c')],
      [editTask(base[0], { title: 'Nouvel intitulé' }, now), base[1]],
      [editTask(base[0], { description: 'Précision' }, now), base[1]],
      [base[0], editTask(base[1], { categoryId: null }, now)],
      [setDone(base[0], true, now).task, base[1]],
      [base[1]],
    ];
    // Chaque état diffère de l'état connu : la relecture est déclenchée.
    for (const v of variants) expect(sameSignature(tasksSignature(v), sig)).toBe(false);
    // Coche puis réouverture : même contenu apparent, mais révision et date ont changé.
    const done = setDone(base[0], true, now).task;
    const reopened = setDone(done, false, '2026-12-02T10:05:00.000Z').task;
    expect(sameSignature(tasksSignature([reopened, base[1]]), sig)).toBe(false);
  });

  it('change après une restauration qui remet une autre version d’une même tâche', () => {
    const restored = [{ ...base[0], revision: 3, updatedAt: '2026-11-20T10:00:00.000Z' }, base[1]];
    expect(sameSignature(tasksSignature(restored), sig)).toBe(false);
  });
});

describe('liens de la description (T11)', () => {
  it('garde les adresses HTTP(S) valides, sans doublon ni ponctuation finale', () => {
    expect(
      descriptionLinks(
        'Voir https://www.example.com/a, puis http://example.org/b). Encore https://www.example.com/a.',
      ),
    ).toEqual(['https://www.example.com/a', 'http://example.org/b']);
    expect(descriptionLinks('javascript:alert(1) ftp://x.y <b>texte</b>')).toEqual([]);
    expect(descriptionLinks(null)).toEqual([]);
    expect(descriptionLinks('https://')).toEqual([]);
    const many = Array.from({ length: 12 }, (_, i) => `https://e${i}.example.com`).join(' ');
    expect(descriptionLinks(many)).toHaveLength(10);
  });
});

describe('saisie et opérations', () => {
  const now = '2026-12-10T10:00:00.000Z';

  it('nettoie et contrôle la saisie (intitulé seul suffisant)', () => {
    expect(cleanInput({ title: '  Acheter  ', description: '  ', categoryId: null })).toEqual({
      title: 'Acheter',
      description: null,
      categoryId: null,
    });
    expect(
      inputError(cleanInput({ title: 'A', description: null, categoryId: null }), settings),
    ).toBeNull();
    expect(inputError({ title: ' ', description: null, categoryId: null }, settings)).toBe('title');
    expect(
      inputError({ title: 'A', description: 'x'.repeat(5001), categoryId: null }, settings),
    ).toBe('description');
    expect(inputError({ title: 'A', description: null, categoryId: 'inconnue' }, settings)).toBe(
      'category',
    );
  });

  it('crée une tâche à réaliser et reconnaît une création renvoyée', () => {
    const t = newTask(
      'n1',
      { title: ' Changer le joint ', description: '', categoryId: 'achats' },
      now,
    );
    expect(t).toEqual({
      id: 'n1',
      categoryId: 'achats',
      title: 'Changer le joint',
      description: null,
      done: false,
      createdAt: now,
      updatedAt: now,
      completedAt: null,
      revision: 1,
    });
    expect(
      sameInput(t, { title: 'Changer le joint', description: null, categoryId: 'achats' }),
    ).toBe(true);
    expect(sameInput(t, { title: 'Autre', description: null, categoryId: 'achats' })).toBe(false);
  });

  it('modifie la fiche, état compris, sans toucher aux champs absents', () => {
    const t = task('a', { description: 'Garder' });
    const e = editTask(t, { title: 'Nouveau', done: true }, now);
    expect(e).toMatchObject({
      title: 'Nouveau',
      description: 'Garder',
      done: true,
      completedAt: now,
      updatedAt: now,
      revision: 2,
      createdAt: t.createdAt,
    });
    const kept = editTask(e, { description: null }, '2026-12-11T10:00:00.000Z');
    expect(kept.completedAt).toBe(now);
    expect(kept.description).toBeNull();
    expect(editTask(e, { done: false }, now).completedAt).toBeNull();
  });

  it('coche et rouvre de façon idempotente', () => {
    const t = task('a');
    const done = setDone(t, true, now);
    expect(done.changed).toBe(true);
    expect(done.task).toMatchObject({ done: true, completedAt: now, revision: 2 });
    const again = setDone(done.task, true, '2026-12-12T00:00:00.000Z');
    expect(again.changed).toBe(false);
    expect(again.task.completedAt).toBe(now);
    const reopened = setDone(done.task, false, now);
    expect(reopened.task).toMatchObject({ done: false, completedAt: null, revision: 3 });
    expect(setDone(t, false, now).changed).toBe(false);
  });
});
