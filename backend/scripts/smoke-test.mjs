// Test de démarrage du serveur compilé (V0.3.2.0) : vérifie que le regroupement par Vite
// (Express, Helmet, Zod, SDK Azure Table) fonctionne réellement sous Node, avec Easy Auth simulé
// par les en-têtes et le stockage Azurite (V0.3.3.0 : tables initialisées), et que l'identité
// simulée ou un stockage autre qu'Azure sont refusés en production.
// Usage : node scripts/smoke-test.mjs [--server <server.js>] [--public <dossier du frontend>]
// Par défaut : dist/server.js et ../frontend/dist (npm run build au préalable). Le paquet ZIP
// est vérifié avec --server <paquet>/server/server.js (frontend public/ détecté automatiquement).
import { TableClient } from '@azure/data-tables';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { ensureAzurite } from './azurite-process.mjs';

const args = process.argv.slice(2);
const option = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const server = resolve(option('--server') ?? 'dist/server.js');
const publicDir = option('--public') ?? (option('--server') ? undefined : '../frontend/dist');
const OWNER = '11111111-2222-4333-8444-555555555555';
const PORT = 4810;
const base = `http://localhost:${PORT}`;
const results = [];
const check = (ok, text) => {
  results.push(ok);
  console.log(`${ok ? 'OK    ' : 'ÉCHEC '} ${text}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

if (!existsSync(server))
  throw Error(`Serveur compilé introuvable : ${server} (lancer npm run build).`);

function start(env) {
  const proc = spawn(process.execPath, [server], {
    env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  proc.stdout.on('data', (d) => (output += d));
  proc.stderr.on('data', (d) => (output += d));
  const exited = new Promise((r) => proc.on('exit', (code) => r(code)));
  return { proc, exited, output: () => output };
}

// 1. Identité simulée refusée en production : arrêt immédiat, code 1, message structuré.
const refused = start({ NODE_ENV: 'production', AUTH_MODE: 'local', PORT: String(PORT) });
const code = await Promise.race([refused.exited, sleep(10000).then(() => 'délai')]);
check(
  code === 1 && refused.output().includes('startup_failed'),
  'démarrage refusé en production avec l’identité simulée',
);
if (code === 'délai') refused.proc.kill();

// 1 bis. Stockage autre qu'Azure refusé en production (Azurite, mémoire).
const noAzure = start({
  NODE_ENV: 'production',
  PORT: String(PORT),
  ALLOWED_USER_OBJECT_IDS: OWNER,
  PUBLIC_ORIGIN: 'https://monptisejour.example',
  STORAGE_BACKEND: 'azurite',
});
const noAzureCode = await Promise.race([noAzure.exited, sleep(10000).then(() => 'délai')]);
check(
  noAzureCode === 1 && noAzure.output().includes('interdit en production'),
  'démarrage refusé en production avec Azurite',
);
if (noAzureCode === 'délai') noAzure.proc.kill();

// Azurite en mémoire (ou instance existante), tables isolées par un préfixe propre au test.
const stopAzurite = await ensureAzurite();
const TABLE_PREFIX = `smoke${Date.now().toString(36)}`;

// 2. Easy Auth et Azurite : santé (stockage initialisé), authentification, en-têtes, frontend.
const prod = start({
  NODE_ENV: 'test',
  AUTH_MODE: 'easyauth',
  PORT: String(PORT),
  ALLOWED_USER_OBJECT_IDS: OWNER,
  PUBLIC_ORIGIN: 'https://monptisejour.example',
  STORAGE_BACKEND: 'azurite',
  TABLE_PREFIX,
  ...(publicDir ? { FRONTEND_DIST: resolve(publicDir) } : {}),
});
let ready = false;
for (let i = 0; i < 50 && !ready; i++) {
  await sleep(200);
  ready = await fetch(`${base}/api/v1/health`).then(
    (r) => r.ok,
    () => false,
  );
}
check(
  ready && prod.output().includes('"message":"started"') && prod.output().includes('storage_ready'),
  'serveur compilé démarré, stockage Azurite initialisé',
);
try {
  const health = await fetch(`${base}/api/v1/health`);
  check(
    JSON.stringify(await health.json()) === '{"status":"ok"}' &&
      health.headers.get('cache-control') === 'no-store',
    'santé publique minimale, sans cache',
  );
  const anonymous = await fetch(`${base}/api/v1/me`);
  check(
    anonymous.status === 401 &&
      anonymous.headers.get('content-type').startsWith('application/problem+json'),
    'API protégée : 401 au format RFC 9457',
  );
  const me = await fetch(`${base}/api/v1/me`, {
    headers: { 'x-ms-client-principal-id': OWNER, 'x-ms-client-principal-name': 'Test' },
  });
  check(me.status === 200 && (await me.json()).objectId === OWNER, 'identité Easy Auth acceptée');
  const login = await fetch(`${base}/calendar`, { redirect: 'manual' });
  check(
    login.status === 302 &&
      login.headers.get('location') === '/.auth/login/aad?post_login_redirect_uri=%2Fcalendar',
    'page sans session redirigée vers la connexion (V0.4.1.0)',
  );
  for (const path of ['/', '/calendar']) {
    const page = await fetch(base + path, { headers: { 'x-ms-client-principal-id': OWNER } });
    const html = await page.text();
    check(
      page.status === 200 &&
        html.includes('<div id="root"') &&
        page.headers.get('content-security-policy')?.includes("default-src 'self'"),
      `frontend servi sur ${path}, avec politique de sécurité du contenu`,
    );
  }
} finally {
  prod.proc.kill();
  await prod.exited;
  for (const table of ['Configuration', 'Planning'])
    await TableClient.fromConnectionString('UseDevelopmentStorage=true', TABLE_PREFIX + table, {
      allowInsecureConnection: true,
    })
      .deleteTable()
      .catch(() => {});
  await stopAzurite();
}

// 3. Télémétrie activée (valeurs fictives, aucun appel à Azure) : la distribution Azure Monitor
// (externe, node_modules) se charge réellement.
const extended = start({
  NODE_ENV: 'test',
  AUTH_MODE: 'easyauth',
  PORT: String(PORT),
  ALLOWED_USER_OBJECT_IDS: OWNER,
  PUBLIC_ORIGIN: 'https://monptisejour.example',
  APPLICATIONINSIGHTS_CONNECTION_STRING:
    'InstrumentationKey=00000000-0000-4000-8000-000000000000;IngestionEndpoint=http://127.0.0.1:9/',
});
let extendedReady = false;
for (let i = 0; i < 75 && !extendedReady; i++) {
  await sleep(200);
  extendedReady = await fetch(`${base}/api/v1/health`).then(
    (r) => r.ok,
    () => false,
  );
}
check(
  extendedReady && extended.output().includes('"telemetry":true'),
  'télémétrie chargée (configuration fictive)',
);
// Régression du POC Azure (14 décembre 2026) : en module ES, les requêtes entrantes n'étaient
// pas instrumentées.
check(
  extended.output().includes('"httpInstrumented":true'),
  'requêtes HTTP entrantes instrumentées par la télémétrie',
);
extended.proc.kill();
await extended.exited;

const failed = results.filter((r) => !r).length;
console.log(
  failed ? `${failed} échec(s) au démarrage du serveur compilé.` : 'Serveur compilé : OK.',
);
// Fin naturelle (process.exit pendant la fermeture des connexions provoque une assertion de
// libuv sous Windows).
process.exitCode = failed ? 1 : 0;
