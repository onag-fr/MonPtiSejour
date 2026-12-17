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

/**
 * Avertissement présenté avant tout téléchargement d'une sauvegarde (AB22, ADR-069, texte validé ;
 * V0.4.5.0, décision D4).
 */
export const EXPORT_WARNING =
  'Ce fichier de sauvegarde peut contenir des données personnelles et financières. Il n’est pas chiffré. Veillez à le conserver dans un emplacement sécurisé et à le supprimer lorsqu’il n’est plus nécessaire.';

/** Enregistre un contenu sous le nom donné (téléchargement du navigateur). */
export function download(content: BlobPart, filename: string, type: string) {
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
