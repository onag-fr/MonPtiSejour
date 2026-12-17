// npm run azurite : Azurite persistant pour le développement local (V0.3.3.0, ADR-031). Données
// dans .azurite/ à la racine du dépôt (exclu de Git, données fictives uniquement), télémétrie
// d'Azurite désactivée. npm run dev:api s'y connecte avec le préfixe de tables « dev ».
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  AZURITE_HOST,
  AZURITE_BLOB_PORT,
  AZURITE_TABLE_PORT,
  azuriteListening,
  rejectPartialAzurite,
  startAzurite,
} from './azurite-process.mjs';

if (await azuriteListening()) {
  console.log(`Azurite répond déjà sur ${AZURITE_HOST}:${AZURITE_TABLE_PORT}.`);
  process.exit(0);
}
await rejectPartialAzurite();
const location = fileURLToPath(new URL('../../.azurite', import.meta.url));
mkdirSync(location, { recursive: true });
const child = startAzurite({ location, stdio: 'inherit' });
console.log(
  `Azurite : tables ${AZURITE_HOST}:${AZURITE_TABLE_PORT}, Blob ${AZURITE_HOST}:${AZURITE_BLOB_PORT}, données dans ${location}`,
);
const stop = () => child.kill();
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
child.on('exit', (code) => process.exit(code ?? 0));
