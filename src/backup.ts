import { type Booking, seed } from './domain';
import { defaults, type Settings } from './settings';
import { migrate, SCHEMA_VERSION } from './migrations';
import { validateData } from './validation';
import { LIMITS } from './limits';
export type Data = {
  settings: Settings;
  bookings: Booking[];
};
// Clé historique conservée pour préserver les données existantes.
export const key = 'lcds-host-manager-v1';
export const preMigrationKey = (from: number) => `${key}:avant-migration-format-${from}`;

/** Erreur de lecture détaillée : sauvegarde refusée ou données locales illisibles. */
export class DataError extends Error {
  constructor(
    message: string,
    readonly details: string[] = [],
  ) {
    super(message);
  }
}

/** Données au format courant respectant tous les invariants techniques. */
export function validData(d: Data) {
  return validateData(d).errors.length === 0;
}

/** Analyse un contenu JSON brut : JSON, migration puis validation. */
function analyze(raw: string, requireVersion: boolean, what: 'Sauvegarde' | 'Données locales') {
  const s = what === 'Sauvegarde' ? '' : 's';
  if (raw.length > LIMITS.fileBytes)
    throw new DataError(`${what} trop volumineuse${s} (10 Mo maximum).`);
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new DataError(`${what} illisible${s} : contenu JSON invalide.`);
  }
  const m = migrate(parsed, { requireVersion });
  if (!m.ok) throw new DataError(`${what} incompatible${s} : ${m.error}`);
  const report = validateData(m.value);
  if (!report.data) throw new DataError(`${what} invalide${s}.`, report.errors);
  return { data: report.data, warnings: report.warnings, from: m.from };
}

export type StoredData = {
  data: Data;
  /** Version du format lue avant migration ; égale à SCHEMA_VERSION si aucune migration. */
  from: number;
  /** Contenu brut lu, null si aucune donnée locale. */
  raw: string | null;
};
/** Lit et migre les données locales sans rien écrire. Lève une DataError si elles sont invalides. */
export function readStorage(): StoredData {
  const raw = localStorage.getItem(key);
  if (!raw)
    return {
      data: { settings: structuredClone(defaults), bookings: structuredClone(seed) },
      from: SCHEMA_VERSION,
      raw: null,
    };
  const { data, from } = analyze(raw, false, 'Données locales');
  return { data, from, raw };
}
export function load(): Data {
  return readStorage().data;
}
/** Contenu brut des données locales, null si absent ou si le stockage est inaccessible. */
export function readRaw(): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
/** Supprime les données locales (réinitialisation confirmée depuis l'écran de récupération). */
export function resetStorage() {
  localStorage.removeItem(key);
}
/** Lecture au démarrage : données utilisables ou motif détaillé de l'échec, sans exception. */
export function startup():
  | { ok: true; stored: StoredData }
  | { ok: false; raw: string | null; message: string; details: string[] } {
  try {
    return { ok: true, stored: readStorage() };
  } catch (e) {
    return {
      ok: false,
      raw: readRaw(),
      message: e instanceof DataError ? e.message : 'Stockage du navigateur inaccessible.',
      details: e instanceof DataError ? e.details : [],
    };
  }
}
/**
 * Conserve une copie du contenu brut avant sa première réécriture au nouveau format.
 * Ne remplace jamais une copie existante. Retourne false si la copie n'a pas pu être écrite
 * (quota du navigateur atteint, par exemple).
 */
export function preserveBeforeMigration(raw: string, from: number) {
  try {
    if (localStorage.getItem(preMigrationKey(from)) === null)
      localStorage.setItem(preMigrationKey(from), raw);
    return true;
  } catch {
    return false;
  }
}
export function persist(d: Data) {
  localStorage.setItem(
    key,
    JSON.stringify({ schemaVersion: SCHEMA_VERSION, settings: d.settings, bookings: d.bookings }),
  );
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
  const { data, warnings } = analyze(raw, true, 'Sauvegarde');
  return { data, warnings };
}
export function parseBackup(raw: string): Data {
  return inspectBackup(raw).data;
}
