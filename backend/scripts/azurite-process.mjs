// Démarrage d'Azurite (émulateur Azure Storage, ADR-031, V0.3.3.0) pour le développement et les
// tests. Toujours sur 127.0.0.1 : tables sur 10002 et, depuis V0.3.5.0, Blob sur 10000 (logo) ; le
// point d'entrée complet ouvre aussi le service de files d'attente (10001), non utilisé. Connexion
// « UseDevelopmentStorage=true »,
// télémétrie d'Azurite désactivée (elle est active par défaut et enverrait des données à
// Microsoft). Si un Azurite répond déjà sur ce port (npm run azurite), il est réutilisé : les tests
// isolent leurs données par un préfixe de tables propre à chaque exécution.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { connect } from 'node:net';

export const AZURITE_HOST = '127.0.0.1';
export const AZURITE_TABLE_PORT = 10002;
export const AZURITE_BLOB_PORT = 10000;

const azuriteMain = join(
  dirname(createRequire(import.meta.url).resolve('azurite/package.json')),
  'dist/src/azurite.js',
);

/** Vrai si les services de table et Blob d'Azurite répondent. */
export async function azuriteListening(timeoutMs = 500) {
  const [table, blob] = await Promise.all(
    [AZURITE_TABLE_PORT, AZURITE_BLOB_PORT].map((port) => portListening(port, timeoutMs)),
  );
  return table && blob;
}

/** Refuse une instance d'Azurite sans service Blob (lancée avant V0.3.5.0) : à relancer. */
export async function rejectPartialAzurite(timeoutMs = 500) {
  const [table, blob] = await Promise.all(
    [AZURITE_TABLE_PORT, AZURITE_BLOB_PORT].map((port) => portListening(port, timeoutMs)),
  );
  if (table !== blob)
    throw new Error(
      'Azurite répond sans l’un de ses services (instance lancée avant V0.3.5.0 ?) : arrêter npm run azurite et le relancer.',
    );
}

function portListening(port, timeoutMs) {
  return new Promise((resolve) => {
    const socket = connect({ host: AZURITE_HOST, port });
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
 * Lance Azurite (tables et Blob). `location` : dossier de persistance ; absent, les données
 * restent en mémoire. Renvoie le processus enfant.
 */
export function startAzurite({ location, stdio = 'ignore' } = {}) {
  const args = [
    azuriteMain,
    '--tableHost',
    AZURITE_HOST,
    '--tablePort',
    String(AZURITE_TABLE_PORT),
    '--blobHost',
    AZURITE_HOST,
    '--blobPort',
    String(AZURITE_BLOB_PORT),
    '--queueHost',
    AZURITE_HOST,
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
  await rejectPartialAzurite();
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
