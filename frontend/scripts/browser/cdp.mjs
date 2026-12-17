// Outillage de test navigateur sans dépendance : Chrome/Edge headless piloté par le protocole
// DevTools (WebSocket natif de Node) et, depuis V0.4.6.0, build servi par le backend Express sur
// Azurite. Profil temporaire vide ; données fictives uniquement.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Chrome ou Edge : variable CHROME_PATH, sinon emplacements Windows usuels. */
export function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean);
  const found = candidates.find((p) => existsSync(p));
  if (!found) throw Error('Chrome ou Edge introuvable : définir CHROME_PATH.');
  return found;
}

const require = createRequire(import.meta.url);
const backendDir = dirname(require.resolve('@monptisejour/backend/package.json'));
const DEMO_FILE = fileURLToPath(new URL('../fixtures/demonstration.json', import.meta.url));

/**
 * Sert un build pour les tests (V0.4.6.0, décision D6), comme en production : backend Express
 * compilé (en-têtes de sécurité et politique de sécurité du contenu), identité simulée, stockage
 * Azurite (tables et conteneurs préfixés, supprimés à l'arrêt). `demo` : heure simulée du serveur
 * (3 décembre 2026, 18 h 30 à Paris) et import de la sauvegarde fictive de démonstration, comme
 * `npm run dev:demo`. Aucune donnée réelle.
 */
export async function startServer(port, { outDir = 'dist', demo = false } = {}) {
  const server = join(backendDir, 'dist/server.js');
  if (!existsSync(server)) throw Error(`Backend compilé introuvable : ${server}`);
  if (!existsSync(resolve(outDir, 'index.html')))
    throw Error(`Frontend compilé introuvable : ${resolve(outDir)}`);
  const backendRequire = createRequire(join(backendDir, 'package.json'));
  const load = (p) => import(pathToFileURL(p).href);
  const { ensureAzurite } = await load(join(backendDir, 'scripts/azurite-process.mjs'));
  const { TableClient } = await load(backendRequire.resolve('@azure/data-tables'));
  const { BlobServiceClient } = await load(backendRequire.resolve('@azure/storage-blob'));
  const prefix = `t${port}${Date.now().toString(36)}`;
  const stopAzurite = await ensureAzurite();
  const base = `http://localhost:${port}`;
  const proc = spawn(process.execPath, [server], {
    stdio: 'ignore',
    env: {
      ...process.env,
      NODE_ENV: 'development',
      AUTH_MODE: 'local',
      PORT: String(port),
      PUBLIC_ORIGIN: base,
      FRONTEND_DIST: resolve(outDir),
      STORAGE_BACKEND: 'azurite',
      TABLE_PREFIX: prefix,
      LOG_LEVEL: 'warn',
      ...(demo ? { SIMULATED_NOW: '2026-12-03T17:30:00.000Z' } : {}),
    },
  });
  const stop = async () => {
    proc.kill();
    // Nettoyage sans effet si Azurite est déjà arrêté (autre serveur de test arrêté avant).
    try {
      for (const name of ['Configuration', 'Planning'])
        await TableClient.fromConnectionString('UseDevelopmentStorage=true', prefix + name, {
          allowInsecureConnection: true,
        })
          .deleteTable()
          .catch(() => undefined);
      const blobs = BlobServiceClient.fromConnectionString('UseDevelopmentStorage=true');
      for await (const c of blobs.listContainers({ prefix }))
        await blobs.deleteContainer(c.name).catch(() => undefined);
    } catch {
      // stockage déjà arrêté : rien à nettoyer
    }
    await stopAzurite();
  };
  let ready = false;
  for (let i = 0; i < 80 && !ready; i++) {
    try {
      ready = (await fetch(base + '/api/v1/health')).ok;
    } catch {
      // pas encore prêt
    }
    if (!ready) await sleep(250);
  }
  if (!ready) {
    await stop();
    throw Error('Le backend ne répond pas (lancer `npm run build --workspace=backend`).');
  }
  if (demo) {
    const file = readFileSync(DEMO_FILE);
    const res = await fetch(base + '/api/v1/backups/import', {
      method: 'POST',
      headers: {
        Origin: base,
        'x-monptisejour-request': '1',
        'Content-Type': 'application/json',
        'X-Backup-Sha256': createHash('sha256').update(file).digest('hex'),
        'X-Accept-Warnings': 'true',
      },
      body: file,
    });
    if (!res.ok) {
      await stop();
      throw Error(`Import de la démonstration refusé (${res.status}).`);
    }
  }
  /** Requête vers l'API, comme l'interface (lecture des données enregistrées). */
  const api = async (path) =>
    (await fetch(base + '/api/v1' + path, { headers: { 'x-monptisejour-request': '1' } })).json();
  return { base, stop, api };
}

/** Lance un navigateur headless et ouvre une session DevTools sur son premier onglet. */
export async function launchBrowser({ port = 9333 } = {}) {
  const profile = mkdtempSync(join(tmpdir(), 'monptisejour-browser-'));
  const proc = spawn(findChrome(), [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    'about:blank',
  ]);
  let target;
  for (let i = 0; i < 60 && !target; i++) {
    await sleep(200);
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      target = list.find((t) => t.type === 'page');
    } catch {
      // pas encore prêt
    }
  }
  if (!target) throw Error('Navigateur headless indisponible.');
  const main = await connect(target.webSocketDebuggerUrl);
  const tabs = [];
  return {
    ...main,
    /** Ouvre un onglet supplémentaire (même profil, même stockage) : tests à plusieurs onglets. */
    async openTab(url) {
      const { result } = await main.send('Target.createTarget', { url: 'about:blank' });
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const t = list.find((x) => x.id === result.targetId);
      const tab = await connect(t.webSocketDebuggerUrl);
      tabs.push(tab);
      if (url) await tab.goto(url);
      return tab;
    },
    async close() {
      tabs.forEach((t) => t.ws.close());
      main.ws.close();
      proc.kill();
      await sleep(500);
      // Le navigateur peut tarder à libérer ses fichiers (EBUSY sous Windows) : nouvelles
      // tentatives, puis abandon silencieux (dossier temporaire) plutôt qu'un test interrompu.
      try {
        rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
      } catch {
        // dossier temporaire laissé au nettoyage du système
      }
    },
  };
}

/** Session DevTools sur un onglet : commandes, évaluation, événements, navigation. */
async function connect(url) {
  const ws = new WebSocket(url);
  await new Promise((r) => ws.addEventListener('open', r));
  let seq = 0;
  const pending = new Map();
  const listeners = [];
  ws.addEventListener('message', ({ data }) => {
    const m = JSON.parse(data);
    if (m.id && pending.has(m.id)) {
      pending.get(m.id)(m);
      pending.delete(m.id);
    } else if (m.method) listeners.forEach((l) => l(m));
  });
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      const id = ++seq;
      pending.set(id, resolve);
      ws.send(JSON.stringify({ id, method, params }));
    });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (r.result?.exceptionDetails) throw Error(r.result.exceptionDetails.exception?.description);
    return r.result?.result?.value;
  };
  await send('Runtime.enable');
  await send('Page.enable');
  // Journal du navigateur : violations de la politique de sécurité du contenu (V0.3.2.0).
  await send('Log.enable');
  return {
    ws,
    send,
    evaluate,
    on: (listener) => listeners.push(listener),
    /** Navigation complète puis attente du premier titre de page. */
    async goto(target) {
      await send('Page.navigate', { url: target });
      for (let i = 0; i < 50; i++) {
        await sleep(200);
        if (
          await evaluate(
            `location.href.startsWith(${JSON.stringify(target.split('?')[0])}) && !!document.querySelector('h1')`,
          )
        )
          break;
      }
      await sleep(300);
    },
  };
}
