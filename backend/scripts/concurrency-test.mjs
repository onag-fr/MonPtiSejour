// Test de concurrence entre deux processus (V0.3.3.0, ADR-018, ADR-067) : deux serveurs compilés
// partagent les mêmes tables Azurite (préfixe propre au test) et reçoivent des écritures
// simultanées fondées sur la même version de configuration. Exactement une réussit, l'autre
// reçoit 412, sans écriture partielle ; une plateforme utilisée n'est jamais supprimée.
// V0.3.4.0 : deux réservations qui se chevauchent ne sont jamais créées toutes les deux, et une
// réservation ne référence jamais une plateforme supprimée, même en concurrence (AB19, ADR-067).
// V0.9.2.0 : checklists de préparation : une seule initialisée malgré deux demandes simultanées,
// aucune case cochée perdue entre les deux processus, aucune checklist orpheline (ADR-070).
// V0.9.3.0 : tâches de l'hébergement (ADR-071) : coches simultanées de tâches différentes sans
// perte, une seule date de réalisation pour une même tâche, aucun doublon d'une création rejouée,
// une seule fiche acceptée sur la même révision, même empreinte vue par les deux processus.
// Usage : node scripts/concurrency-test.mjs (npm run build au préalable ; inclus dans npm run check).
import { TableClient } from '@azure/data-tables';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { ensureAzurite } from './azurite-process.mjs';

const server = resolve('dist/server.js');
if (!existsSync(server)) throw Error(`Serveur compilé introuvable : ${server} (npm run build).`);
const OWNER = '11111111-2222-4333-8444-555555555555';
const ORIGIN = 'https://monptisejour.example';
const PORTS = [4821, 4822];
const PREFIX = `conc${Date.now().toString(36)}`;
const results = [];
const check = (ok, text) => {
  results.push(ok);
  console.log(`${ok ? 'OK    ' : 'ÉCHEC '} ${text}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const table = (name) =>
  TableClient.fromConnectionString('UseDevelopmentStorage=true', PREFIX + name, {
    allowInsecureConnection: true,
  });

const stopAzurite = await ensureAzurite();
const procs = PORTS.map((port) =>
  spawn(process.execPath, [server], {
    env: {
      PATH: process.env.PATH,
      SystemRoot: process.env.SystemRoot,
      NODE_ENV: 'test',
      AUTH_MODE: 'easyauth',
      PORT: String(port),
      ALLOWED_USER_OBJECT_IDS: OWNER,
      PUBLIC_ORIGIN: ORIGIN,
      STORAGE_BACKEND: 'azurite',
      TABLE_PREFIX: PREFIX,
      LOG_LEVEL: 'error',
    },
    stdio: 'ignore',
  }),
);
const base = (i) => `http://localhost:${PORTS[i]}/api/v1`;
const headers = (version) => ({
  'content-type': 'application/json',
  'x-ms-client-principal-id': OWNER,
  'x-ms-client-principal-name': 'Test',
  origin: ORIGIN,
  'x-monptisejour-request': '1',
  ...(version === undefined ? {} : { 'if-match': `"${version}"` }),
});
const call = (i, method, path, version, body) =>
  fetch(base(i) + path, {
    method,
    headers: headers(version),
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const bootstrap = async (i = 0) => (await call(i, 'GET', '/bootstrap')).json();

try {
  // Les deux processus initialisent les mêmes tables en même temps (ADR-056).
  let ready = false;
  for (let i = 0; i < 75 && !ready; i++) {
    await sleep(200);
    const status = await Promise.all(
      [0, 1].map((n) =>
        fetch(base(n) + '/health').then(
          (r) => r.status,
          () => 0,
        ),
      ),
    );
    ready = status.every((s) => s === 200);
  }
  check(ready, 'deux processus démarrés et initialisés sur les mêmes tables');
  const start = await bootstrap();
  check(
    start.version === 1 && start.platforms.length === 3,
    'initialisation simultanée : un seul état initial (version 1, 3 plateformes)',
  );

  // Paramètres modifiés simultanément par les deux processus à partir de la même version.
  const general = { ...start.settings };
  for (const key of [
    'pricing',
    'touristTaxRules',
    'trackPayments',
    'logoContentType',
    'preparation',
    'tasks',
  ])
    delete general[key];
  for (let round = 0; round < 5; round++) {
    const { version } = await bootstrap();
    const responses = await Promise.all(
      [0, 1].map((n) =>
        call(n, 'PUT', '/settings', version, { ...general, propertyName: `Processus ${n}` }),
      ),
    );
    const codes = responses.map((r) => r.status).sort();
    const after = await bootstrap(1);
    const winner = responses.findIndex((r) => r.status === 200);
    check(
      codes.join() === '200,412' &&
        after.version === version + 1 &&
        after.settings.propertyName === `Processus ${winner}`,
      `paramètres, tour ${round + 1} : une écriture acceptée, l'autre refusée (412)`,
    );
  }

  // Créations simultanées de deux plateformes distinctes sur la même version.
  const { version } = await bootstrap();
  const created = await Promise.all(
    [0, 1].map((n) =>
      call(n, 'POST', '/platforms', version, {
        id: `p${n}`,
        name: `Plateforme ${n}`,
        color: '#123456',
        active: true,
      }),
    ),
  );
  const afterCreate = await bootstrap();
  check(
    created
      .map((r) => r.status)
      .sort()
      .join() === '201,412' &&
      afterCreate.platforms.length === 4 &&
      afterCreate.version === version + 1,
    'créations simultanées : une seule plateforme ajoutée, aucune écriture partielle',
  );

  // Plateforme utilisée par une réservation : jamais supprimée, même par deux suppressions
  // simultanées.
  const reservation = (id, o = {}) => ({
    id,
    name: 'Voyageur fictif',
    platform: 'Booking',
    start: '2027-06-01',
    end: '2027-06-04',
    arrival: '16:00',
    departure: '11:00',
    adults: 2,
    children: 0,
    babies: 0,
    reference: '',
    welcome: '',
    notes: '',
    ...o,
  });
  const used = await call(0, 'POST', '/reservations', undefined, reservation('concurrence'));
  const v = afterCreate.version;
  const deletions = await Promise.all(
    [0, 1].map((n) => call(n, 'DELETE', '/platforms/Booking', v)),
  );
  const finalState = await bootstrap();
  check(
    used.status === 201 &&
      deletions.every((r) => r.status === 409) &&
      finalState.platforms.some((p) => p.id === 'Booking') &&
      finalState.version === v,
    'plateforme utilisée : suppression refusée par les deux processus (409)',
  );

  // Réservations (V0.3.4.0) : deux créations simultanées qui se chevauchent, une par processus.
  for (let round = 0; round < 5; round++) {
    const day = String(10 + round * 4).padStart(2, '0');
    const dates = { start: `2027-07-${day}`, end: `2027-07-${String(12 + round * 4)}` };
    const responses = await Promise.all(
      [0, 1].map((n) =>
        call(n, 'POST', '/reservations', undefined, reservation(`chev-${round}-${n}`, dates)),
      ),
    );
    const codes = responses.map((r) => r.status).sort();
    const bodies = await Promise.all(responses.map((r) => r.json()));
    const listed = await (
      await call(1, 'GET', `/reservations?from=${dates.start}&to=${dates.end}`)
    ).json();
    check(
      codes.join() === '201,409' &&
        bodies.some((b) => b.code === 'OVERLAP') &&
        listed.reservations.length === 1,
      `chevauchement, tour ${round + 1} : une création acceptée, l'autre refusée (409 OVERLAP)`,
    );
  }

  // Suppression d'une plateforme pendant la création d'une réservation qui l'utilise (AB19) :
  // jamais de réservation référençant une plateforme supprimée.
  for (let round = 0; round < 5; round++) {
    const id = `course${round}`;
    const { version: before } = await bootstrap();
    await call(0, 'POST', '/platforms', before, {
      id,
      name: `Course ${round}`,
      color: '#123456',
      active: true,
    });
    const { version } = await bootstrap();
    const day = String(1 + round * 4).padStart(2, '0');
    const [deleted, created] = await Promise.all([
      call(0, 'DELETE', `/platforms/${id}`, version),
      call(
        1,
        'POST',
        '/reservations',
        undefined,
        reservation(`resa-${id}`, {
          platform: id,
          start: `2027-08-${day}`,
          end: `2027-08-${String(3 + round * 4).padStart(2, '0')}`,
        }),
      ),
    ]);
    const state = await bootstrap();
    const platform = state.platforms.find((p) => p.id === id);
    const exists = (await call(1, 'GET', `/reservations/resa-${id}`)).status === 200;
    check(
      !exists || platform !== undefined,
      `suppression concurrente, tour ${round + 1} : suppression ${deleted.status}, création ${created.status}, ${exists ? 'plateforme conservée' : 'aucune réservation'}`,
    );
  }

  // Préparation de l'hébergement (V0.9.2.0) : checklist par défaut de 50 tâches, activée.
  {
    const { version } = await bootstrap();
    const tasks = Array.from({ length: 50 }, (_, i) => ({
      id: `m${i}`,
      categoryId: null,
      label: `Tâche ${i}`,
    }));
    await call(0, 'PUT', '/settings/preparation', version, {
      enabled: true,
      categories: [],
      tasks,
    });
    await call(
      0,
      'POST',
      '/reservations',
      undefined,
      reservation('prep-1', {
        start: '2027-09-01',
        end: '2027-09-04',
      }),
    );
    const inits = await Promise.all(
      [0, 1].map((i) => call(i, 'POST', '/reservations/prep-1/checklist')),
    );
    const bodies = await Promise.all(inits.map((r) => r.json()));
    check(
      inits
        .map((r) => r.status)
        .sort()
        .join() === '200,201' &&
        JSON.stringify(bodies[0].checklist) === JSON.stringify(bodies[1].checklist),
      `initialisations simultanées : une seule checklist (${inits.map((r) => r.status).join(', ')})`,
    );
    const ids = bodies[0].checklist.tasks.map((t) => t.id);
    const patches = await Promise.all(
      ids.map((id, n) =>
        call(n % 2, 'PATCH', `/reservations/prep-1/checklist/tasks/${id}`, undefined, {
          done: true,
        }),
      ),
    );
    const final = await (await call(1, 'GET', '/reservations/prep-1/checklist')).json();
    check(
      patches.every((r) => r.status === 200) &&
        final.checklist.tasks.length === 50 &&
        final.checklist.tasks.every((t) => t.done),
      `50 tâches cochées par les deux processus en même temps : aucune perte (${final.checklist.tasks.filter((t) => t.done).length}/50)`,
    );
    await call(
      0,
      'POST',
      '/reservations',
      undefined,
      reservation('prep-2', {
        start: '2027-10-01',
        end: '2027-10-04',
      }),
    );
    const c2 = await (await call(0, 'POST', '/reservations/prep-2/checklist')).json();
    const [removed] = await Promise.all([
      call(0, 'DELETE', '/reservations/prep-2', 1),
      ...c2.checklist.tasks.slice(0, 10).map((t) =>
        call(1, 'PATCH', `/reservations/prep-2/checklist/tasks/${t.id}`, undefined, {
          done: true,
        }),
      ),
    ]);
    const orphan = await table('Planning')
      .getEntity('PLANNING', 'CHECKLIST_prep-2')
      .then(
        (e) => e.tombstone !== true,
        () => false,
      );
    const kept = (await call(1, 'GET', '/reservations/prep-2')).status === 200;
    check(
      removed.status === 204 && !kept && !orphan,
      `suppression pendant des cases cochées : réservation ${removed.status}, aucune checklist orpheline`,
    );
  }

  // Gestion des tâches (V0.9.3.0, ADR-071) : 40 tâches, coches réparties entre les deux processus.
  {
    const { version } = await bootstrap();
    await call(0, 'PUT', '/settings/tasks', version, { enabled: true, categories: [] });
    const ids = Array.from({ length: 40 }, (_, i) => `tache-${i}`);
    const created = await Promise.all(
      ids.map((id, n) => call(n % 2, 'POST', '/tasks', undefined, { id, title: `Tâche ${n}` })),
    );
    const done = await Promise.all(
      ids.map((id, n) => call(n % 2, 'POST', `/tasks/${id}/complete`)),
    );
    const list = (await (await call(1, 'GET', '/tasks')).json()).tasks;
    check(
      created.every((r) => r.status === 201) &&
        done.every((r) => r.status === 200) &&
        list.length === 40 &&
        list.every((x) => x.done),
      `40 tâches cochées par les deux processus en même temps : aucune perte (${list.filter((x) => x.done).length}/40)`,
    );
    const twice = await Promise.all(
      [0, 1].map((i) => call(i, 'POST', '/tasks', undefined, { id: 'rejouee', title: 'Rejouée' })),
    );
    const sameTask = await Promise.all(
      [0, 1].map((i) => call(i, 'POST', '/tasks/rejouee/complete')),
    );
    const dates = await Promise.all(sameTask.map(async (r) => (await r.json()).task.completedAt));
    check(
      twice
        .map((r) => r.status)
        .sort()
        .join() === '200,201' && dates[0] === dates[1],
      `création rejouée simultanément : une seule tâche (${twice.map((r) => r.status).join(', ')}) ; même tâche cochée deux fois : une seule date`,
    );
    const edits = await Promise.all(
      [0, 1].map((i) => call(i, 'PATCH', '/tasks/tache-0', 2, { title: `Fiche ${i}` })),
    );
    check(
      edits
        .map((r) => r.status)
        .sort()
        .join() === '200,412',
      `deux fiches sur la même révision : une acceptée, l’autre refusée (${edits.map((r) => r.status).join(', ')})`,
    );
    const [s0, s1] = await Promise.all([bootstrap(0), bootstrap(1)]);
    check(
      JSON.stringify(s0.tasksSignature) === JSON.stringify(s1.tasksSignature) &&
        s0.tasksSignature.total === 41,
      `même empreinte des tâches vue par les deux processus (${s0.tasksSignature.open}/${s0.tasksSignature.total})`,
    );
  }
} finally {
  for (const p of procs) p.kill();
  await Promise.all(
    procs.map((p) => new Promise((r) => (p.exitCode === null ? p.once('exit', r) : r()))),
  );
  for (const name of ['Configuration', 'Planning'])
    await table(name)
      .deleteTable()
      .catch(() => {});
  await stopAzurite();
}

const failed = results.filter((r) => !r).length;
console.log(
  failed ? `${failed} échec(s) de concurrence.` : 'Concurrence entre deux processus : OK.',
);
process.exitCode = failed ? 1 : 0;
