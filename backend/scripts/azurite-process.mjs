// Démarrage d'Azurite (émulateur Azure Table Storage, ADR-031, V0.3.3.0) pour le développement et
// les tests. Toujours sur 127.0.0.1, port de table 10002 (connexion « UseDevelopmentStorage=true »),
// télémétrie d'Azurite désactivée (elle est active par défaut et enverrait des données à
// Microsoft). Si un Azurite répond déjà sur ce port (npm run azurite), il est réutilisé : les tests
// isolent leurs données par un préfixe de tables propre à chaque exécution.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { connect } from 'node:net';

export const AZURITE_HOST = '127.0.0.1';
export const AZURITE_TABLE_PORT = 10002;

const azuriteTable = join(
  dirname(createRequire(import.meta.url).resolve('azurite/package.json')),
  'dist/src/table/main.js',
);

/** Vrai si un service écoute sur le port de table d'Azurite. */
export function azuriteListening(timeoutMs = 500) {
  return new Promise((resolve) => {
    const socket = connect({ host: AZURITE_HOST, port: AZURITE_TABLE_PORT });
    const done = (ok) => {
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs, () => done(false));
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
  });
}

/**
 * Lance le service de table d'Azurite. `location` : dossier de persistance ; absent, les données
 * restent en mémoire. Renvoie le processus enfant.
 */
export function startAzurite({ location, stdio = 'ignore' } = {}) {
  const args = [
    azuriteTable,
    '--tableHost',
    AZURITE_HOST,
    '--tablePort',
    String(AZURITE_TABLE_PORT),
    '--disableTelemetry',
    '--silent',
    ...(location ? ['--location', location] : ['--inMemoryPersistence']),
  ];
  return spawn(process.execPath, args, { stdio });
}

/**
 * Garantit qu'Azurite répond (réutilise une instance existante, sinon en démarre une en
 * mémoire) ; renvoie une fonction d'arrêt (sans effet sur une instance réutilisée).
 */
export async function ensureAzurite() {
  if (await azuriteListening()) return async () => {};
  const child = startAzurite();
  for (let i = 0; i < 100; i++) {
    if (await azuriteListening()) {
      return async () => {
        child.kill();
        await new Promise((r) => (child.exitCode === null ? child.once('exit', r) : r()));
      };
    }
    if (child.exitCode !== null) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  child.kill();
  throw new Error(`Azurite n'a pas démarré sur ${AZURITE_HOST}:${AZURITE_TABLE_PORT}`);
}
