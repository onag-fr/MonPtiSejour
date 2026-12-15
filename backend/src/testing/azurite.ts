/**
 * Aide aux tests d'intégration avec Azurite (V0.3.3.0, AB15). Azurite est démarré par la mise en
 * place globale de Vitest (`backend/scripts/vitest-azurite.mjs`). Chaque appel attribue un préfixe
 * de tables propre (isolation des données des tests, jamais de ressource Azure) et fournit le
 * nettoyage de ces tables.
 */
import { TableClient } from '@azure/data-tables';
import { azuriteListening } from '../../scripts/azurite-process.mjs';
import type { StorageConfig } from '../config';

let counter = 0;

/** Configuration de stockage Azurite isolée et fonction de nettoyage de ses tables. */
export async function azuriteStorage(tables: string[]) {
  if (!(await azuriteListening(2000)))
    throw new Error('Azurite ne répond pas (mise en place globale de Vitest)');
  const id = `t${Date.now().toString(36)}${process.pid.toString(36)}${(counter++).toString(36)}`;
  const tablePrefix = id.slice(-20).replace(/^[0-9]/, 't');
  const storage: Extract<StorageConfig, { kind: 'azurite' }> = { kind: 'azurite', tablePrefix };
  const cleanup = async () => {
    for (const t of tables)
      await TableClient.fromConnectionString('UseDevelopmentStorage=true', tablePrefix + t, {
        allowInsecureConnection: true,
      }).deleteTable();
  };
  return { storage, cleanup };
}
