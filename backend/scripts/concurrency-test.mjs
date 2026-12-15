// Test de concurrence entre deux processus (V0.3.3.0, ADR-018, ADR-067) : deux serveurs compilés
// partagent les mêmes tables Azurite (préfixe propre au test) et reçoivent des écritures
// simultanées fondées sur la même version de configuration. Exactement une réussit, l'autre
// reçoit 412, sans écriture partielle ; une plateforme utilisée n'est jamais supprimée.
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
  for (const key of ['pricing', 'touristTaxRules', 'trackPayments', 'logoContentType'])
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

  // Plateforme utilisée par une réservation (écrite directement, module de V0.3.4.0) : jamais
  // supprimée, même par deux suppressions simultanées.
  await table('Planning').createEntity({
    partitionKey: 'PLANNING',
    rowKey: 'RESERVATION_concurrence',
    platform: 'Booking',
    optionIdsJson: '[]',
  });
  const v = afterCreate.version;
  const deletions = await Promise.all(
    [0, 1].map((n) => call(n, 'DELETE', '/platforms/Booking', v)),
  );
  const finalState = await bootstrap();
  check(
    deletions.every((r) => r.status === 409) &&
      finalState.platforms.some((p) => p.id === 'Booking') &&
      finalState.version === v,
    'plateforme utilisée : suppression refusée par les deux processus (409)',
  );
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
