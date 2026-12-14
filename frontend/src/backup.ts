import { SCHEMA_VERSION } from '@monptisejour/shared/migrations';
import { analyzeContent, type Data } from '@monptisejour/shared/dataContent';
import { createLocalStorageRepository, STORAGE_KEY } from './repositories/localStorageRepository';

export { DataError, validData, type Data } from '@monptisejour/shared/dataContent';

// Compatibilité des scripts historiques (scripts/test-settings.cjs).
export const key = STORAGE_KEY;
export function load(): Data {
  const r = createLocalStorageRepository().load();
  if (!r.ok) throw Error(r.message);
  return r.data;
}

function download(content: string, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const stamp = () => new Date().toISOString().replace(/[:.]/g, '-');
export function downloadBackup(d: Data) {
  download(
    JSON.stringify(
      {
        schemaVersion: SCHEMA_VERSION,
        createdAt: new Date().toISOString(),
        settings: d.settings,
        bookings: d.bookings,
      },
      null,
      2,
    ),
    'MonPtiSejour-Backup-' + stamp() + '.json',
    'application/json',
  );
}
/** Télécharge le contenu local tel quel, même illisible, pour analyse ou récupération. */
export function downloadRaw(raw: string) {
  download(raw, 'MonPtiSejour-Donnees-brutes-' + stamp() + '.txt', 'text/plain');
}
/** Analyse une sauvegarde : données nettoyées et avertissements métier, ou DataError détaillée. */
export function inspectBackup(raw: string) {
  const { data, warnings } = analyzeContent(raw, true, 'Sauvegarde');
  return { data, warnings };
}
export function parseBackup(raw: string): Data {
  return inspectBackup(raw).data;
}
