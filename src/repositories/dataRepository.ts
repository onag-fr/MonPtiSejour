import type { Data } from '../dataContent';

export type LoadSuccess = {
  ok: true;
  data: Data;
  /** Version du format lue avant migration ; égale à SCHEMA_VERSION si aucune migration. */
  from: number;
  /** Contenu brut lu, null si aucune donnée enregistrée. */
  raw: string | null;
};
export type LoadFailure = {
  ok: false;
  /** Contenu brut, null si absent ou si le stockage est inaccessible. */
  raw: string | null;
  message: string;
  details: string[];
};
export type LoadResult = LoadSuccess | LoadFailure;

export type SaveResult = { ok: true } | { ok: false; message: string };

/**
 * Accès aux données de l'application, indépendant du support (LocalStorage aujourd'hui, API
 * Azure demain). Aucune méthode ne lève d'exception : les échecs sont décrits dans le résultat.
 */
export interface DataRepository {
  /** Lit les données sans rien écrire ; données de démonstration si rien n'est enregistré. */
  load(): LoadResult;
  save(data: Data): SaveResult;
  /** Contenu brut enregistré, même illisible, pour export ou récupération. */
  readRaw(): string | null;
  /** Supprime les données courantes (réinitialisation confirmée). */
  reset(): SaveResult;
  /** Conserve une copie du contenu d'origine avant sa première réécriture au nouveau format. */
  preserveBeforeMigration(raw: string, from: number): boolean;
}
