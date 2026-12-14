// Outillage de test navigateur sans dépendance : Chrome/Edge headless piloté par le protocole
// DevTools (WebSocket natif de Node) et prévisualisation Vite du build (dist/).
// Les tests utilisent un profil temporaire vide : uniquement les données de démonstration.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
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

// Vite est installé à la racine de l'espace de travail npm (V0.3.1.0) : chemin résolu par Node.
const viteBin = join(
  dirname(createRequire(import.meta.url).resolve('vite/package.json')),
  'bin/vite.js',
);

/** Démarre `vite preview` sur un build existant (dist/ ou dist-demo/) et attend qu'il réponde. */
export async function startPreview(port, outDir = 'dist') {
  const proc = spawn(
    process.execPath,
    [viteBin, 'preview', '--port', String(port), '--strictPort', '--outDir', outDir],
    { stdio: 'ignore' },
  );
  const base = `http://localhost:${port}`;
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(base)).ok) return { base, stop: () => proc.kill() };
    } catch {
      // pas encore prêt
    }
    await sleep(250);
  }
  proc.kill();
  throw Error('vite preview ne répond pas (lancer `npm run build` au préalable).');
}

/**
 * Sert un build pour les tests : `vite preview` par défaut, ou, avec l'option `--server=api`,
 * le backend Express compilé (V0.3.2.0), comme en production : en-têtes de sécurité et politique
 * de sécurité du contenu compris. Identité simulée (mode local), aucune donnée réelle.
 */
export async function startServer(port, outDir = 'dist') {
  if (!process.argv.includes('--server=api')) return startPreview(port, outDir);
  const server = join(
    dirname(createRequire(import.meta.url).resolve('@monptisejour/backend/package.json')),
    'dist/server.js',
  );
  if (!existsSync(server)) throw Error(`Backend compilé introuvable : ${server}`);
  const proc = spawn(process.execPath, [server], {
    stdio: 'ignore',
    env: {
      ...process.env,
      NODE_ENV: 'development',
      AUTH_MODE: 'local',
      PORT: String(port),
      PUBLIC_ORIGIN: `http://localhost:${port}`,
      FRONTEND_DIST: resolve(outDir),
      LOG_LEVEL: 'warn',
    },
  });
  const base = `http://localhost:${port}`;
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(base + '/api/v1/health')).ok) return { base, stop: () => proc.kill() };
    } catch {
      // pas encore prêt
    }
    await sleep(250);
  }
  proc.kill();
  throw Error('Le backend ne répond pas (lancer `npm run build --workspace=backend`).');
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
