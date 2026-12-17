import { analyzeContent, type Data } from '@monptisejour/shared/dataContent';
import { defaults } from '@monptisejour/shared/settings';
import { legacyRaw, STORAGE_KEY } from './legacy/localData';

export { DataError, validData, type Data } from '@monptisejour/shared/dataContent';

// Compatibilité des scripts historiques (scripts/test-settings.cjs) : lecture seule des anciennes
// données du navigateur (V0.4.6.0, décision D4) ; paramètres initiaux sans réservation si absentes.
export const key = STORAGE_KEY;
export function load(): Data {
  const raw = legacyRaw(key);
  if (!raw) return { settings: structuredClone(defaults), bookings: [] };
  return analyzeContent(raw, false, 'Données locales').data;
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
/** Télécharge d'anciennes données du navigateur telles quelles, même illisibles (purge, D5). */
export function downloadRaw(raw: string) {
  download(raw, 'MonPtiSejour-Anciennes-donnees-' + stamp() + '.json', 'application/json');
}
/** Analyse une sauvegarde : données nettoyées et avertissements métier, ou DataError détaillée. */
export function inspectBackup(raw: string) {
  const { data, warnings } = analyzeContent(raw, true, 'Sauvegarde');
  return { data, warnings };
}
export function parseBackup(raw: string): Data {
  return inspectBackup(raw).data;
}
