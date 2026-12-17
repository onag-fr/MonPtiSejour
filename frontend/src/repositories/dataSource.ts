import type { Data } from '@monptisejour/shared/dataContent';
import type { DataRepository, LoadResult, SaveResult } from './dataRepository';

/** Versions connues du serveur (mode `api`) : configuration et planning (V0.4.3.0, D3). */
export type Versions = { config: number; planning: number };

/**
 * Source des données de l'application, asynchrone (V0.4.1.0) : prépare le passage à l'API
 * (lots 0.4.2 et 0.4.3). Aucune méthode ne rejette : les échecs sont décrits dans le résultat.
 * Le dépôt LocalStorage reste synchrone (écran de récupération, assertions historiques).
 */
export interface DataSource {
  load(): Promise<LoadResult>;
  save(data: Data): Promise<SaveResult>;
  /** Prévient lorsque les données sont modifiées ailleurs ; retourne la fonction de désabonnement. */
  subscribe(listener: () => void): () => void;
  /**
   * Versions connues du serveur (mode `api`, V0.4.2.0 et V0.4.3.0) ; null avant chargement ou
   * pendant un enregistrement. Absente : pas de serveur.
   */
  versions?(): Versions | null;
}

/** Source adossée au dépôt LocalStorage : comportement identique, résultat différé. */
export function localDataSource(repository: DataRepository): DataSource {
  return {
    load: async () => repository.load(),
    save: async (data) => repository.save(data),
    subscribe: (listener) => repository.subscribe(listener),
  };
}
