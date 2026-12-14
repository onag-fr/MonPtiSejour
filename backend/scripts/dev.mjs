// Développement du backend (npm run dev:api) sans outil supplémentaire : Vite reconstruit
// dist/server.js à chaque modification et Node le relance (--watch). Identité simulée, port 3000 ;
// le frontend (npm run dev, port 5173) redirige /api vers ce serveur.
import { spawn } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const vite = join(
  dirname(createRequire(import.meta.url).resolve('vite/package.json')),
  'bin/vite.js',
);
const bundle = 'dist/server.js';
rmSync(bundle, { force: true });
const builder = spawn(process.execPath, [vite, 'build', '--watch'], { stdio: 'inherit' });

while (!existsSync(bundle)) await new Promise((r) => setTimeout(r, 300));
const server = spawn(process.execPath, ['--watch', bundle], {
  stdio: 'inherit',
  env: { NODE_ENV: 'development', AUTH_MODE: 'local', ...process.env },
});

const stop = () => {
  builder.kill();
  server.kill();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
