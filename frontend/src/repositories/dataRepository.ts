import type { Data } from '@monptisejour/shared/dataContent';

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
  /** Serveur injoignable ou session refusée au chargement (mode `api`, V0.4.2.0). */
  server?: boolean;
};
export type LoadResult = LoadSuccess | LoadFailure;

export type SaveResult =
  | {
      ok: true;
      /** Message à afficher à la place du message habituel (mode `api`, V0.4.3.0, D6). */
      notice?: string;
    }
  | {
      ok: false;
      /** true si les données ont été modifiées ailleurs depuis la dernière lecture (AUD-02). */
      conflict: boolean;
      message: string;
      /**
       * Données réellement enregistrées après un échec en cours de route (mode `api`, V0.4.2.0,
       * décision D3) : à afficher à la place des précédentes ; la saisie reste dans le formulaire.
       */
      current?: Data;
      /** Session expirée : l'enregistrement peut être rejoué après reconnexion (décision D6). */
      retryAfterLogin?: boolean;
    };

/**
 * Accès aux données de l'application, indépendant du support (LocalStorage aujourd'hui, API
 * Azure demain). Aucune méthode ne lève d'exception : les échecs sont décrits dans le résultat.
 *
 * Contrôle de concurrence optimiste : le dépôt mémorise la révision lue ; un enregistrement est
 * refusé si les données ont été modifiées ailleurs depuis (autre onglet), sauf `force`.
 */
export interface DataRepository {
  /** Lit les données sans rien écrire ; données initiales (installation vide) si rien n'est enregistré. */
  load(): LoadResult;
  save(data: Data, options?: { force?: boolean }): SaveResult;
  /** Prévient lorsque les données sont modifiées ailleurs ; retourne la fonction de désabonnement. */
  subscribe(listener: () => void): () => void;
  /** Contenu brut enregistré, même illisible, pour export ou récupération. */
  readRaw(): string | null;
  /** Supprime les données courantes (réinitialisation confirmée). */
  reset(): SaveResult;
  /** Conserve une copie du contenu d'origine avant sa première réécriture au nouveau format. */
  preserveBeforeMigration(raw: string, from: number): boolean;
}

export const CONFLICT_MESSAGE =
  'Les données ont été modifiées dans un autre onglet depuis leur chargement.';
