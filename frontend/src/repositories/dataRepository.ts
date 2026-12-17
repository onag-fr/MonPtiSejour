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
