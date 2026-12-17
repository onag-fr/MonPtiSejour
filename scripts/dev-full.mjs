// npm run dev:full (V0.4.1.0, décision D3) : environnement complet de développement en mode
// serveur. Azurite persistant (npm run azurite, réutilisé s'il répond déjà), backend
// (npm run dev:api, identité simulée, port 3000) et frontend en mode `server`
// (VITE_DATA_SOURCE=api, port 5173, /api redirigé vers le backend). Ctrl+C arrête l'ensemble.
// Données fictives uniquement (.azurite/, exclu de Git).
import { spawn } from 'node:child_process';

const run = (args) => spawn('npm', args, { stdio: 'inherit', shell: process.platform === 'win32' });
const children = [
  run(['run', 'azurite']),
  run(['run', 'dev:api']),
  run(['run', 'dev:server', '--workspace=frontend']),
];
const stop = () => {
  for (const c of children) if (c.exitCode === null) c.kill();
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
// L'arrêt d'un des trois (hors Azurite déjà démarré ailleurs, qui se termine aussitôt) arrête
// les autres.
children.slice(1).forEach((c) => c.on('exit', stop));
