// npm run dev (V0.4.6.0, décision D2 ; anciennement npm run dev:full, V0.4.1.0) : environnement
// complet de développement. Azurite persistant (npm run azurite, réutilisé s'il répond déjà),
// backend (identité simulée, port 3000) et frontend (port 5173, /api redirigé vers le backend).
// Ctrl+C arrête l'ensemble. Données fictives uniquement (.azurite/, exclu de Git).
//
// npm run dev:demo (V0.4.6.0, décision D3) : même environnement sur des tables Azurite dédiées
// (préfixe `demo`), heure simulée du serveur (3 décembre 2026, 18 h 30 à Paris) alignée sur
// l'horloge de démonstration de l'interface, bandeau de démonstration. Au premier lancement,
// les tables sont remplies par l'import de la sauvegarde fictive
// frontend/scripts/fixtures/demonstration.json ; `npm run dev:demo -- --reset` la réimporte.
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const demo = process.argv.includes('--demo');
const reset = process.argv.includes('--reset');
const API = 'http://localhost:3000/api/v1';
const DEMO_FILE = new URL('../frontend/scripts/fixtures/demonstration.json', import.meta.url);

const run = (args, env = {}) =>
  spawn('npm', args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env, ...env },
  });
const children = [
  run(['run', 'azurite']),
  run(
    ['run', 'dev:api'],
    demo ? { TABLE_PREFIX: 'demo', SIMULATED_NOW: '2026-12-03T17:30:00.000Z' } : {},
  ),
  run(['run', demo ? 'dev:demo' : 'dev', '--workspace=frontend']),
];
const stop = () => {
  for (const c of children) if (c.exitCode === null) c.kill();
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
// L'arrêt d'un des trois (hors Azurite déjà démarré ailleurs, qui se termine aussitôt) arrête
// les autres.
children.slice(1).forEach((c) => c.on('exit', stop));

/** Requête vers le backend local (identité simulée, en-têtes de l'interface). */
const api = async (method, path, body, headers = {}) => {
  const res = await fetch(API + path, {
    method,
    headers: { Origin: 'http://localhost:3000', 'x-monptisejour-request': '1', ...headers },
    body,
  });
  return { status: res.status, body: await res.json().catch(() => null) };
};

/** Démonstration : import de la sauvegarde fictive si les tables sont vides (ou --reset). */
async function seedDemo() {
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch(API + '/health')).ok) break;
    } catch {
      // backend pas encore prêt
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  const list = await api('GET', '/reservations');
  if (list.status !== 200) return console.error('Démonstration : backend injoignable.');
  if (list.body.reservations.length && !reset) return;
  const file = readFileSync(DEMO_FILE);
  const sha256 = createHash('sha256').update(file).digest('hex');
  const json = { 'Content-Type': 'application/json' };
  const imported = await api('POST', '/backups/import', file, {
    ...json,
    'X-Backup-Sha256': sha256,
    'X-Accept-Warnings': 'true',
  });
  console.log(
    imported.status === 200
      ? 'Démonstration : données fictives importées.'
      : `Démonstration : import refusé (${imported.status}).`,
  );
}
if (demo) void seedDemo();
