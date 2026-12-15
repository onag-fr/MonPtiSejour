// Mise en place globale de Vitest (V0.3.3.0) : Azurite en mémoire pour les tests d'intégration,
// démarré une seule fois et arrêté à la fin (aucun processus orphelin). Un Azurite déjà lancé
// (npm run azurite) est réutilisé et laissé en place ; les tests isolent leurs tables par préfixe.
import { ensureAzurite } from './azurite-process.mjs';

let stop;

export async function setup() {
  stop = await ensureAzurite();
}

export async function teardown() {
  await stop?.();
}
