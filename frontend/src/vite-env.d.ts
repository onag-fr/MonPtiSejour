/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Source des données (V0.4.1.0) : `api` pour le mode serveur, sinon stockage local. */
  readonly VITE_DATA_SOURCE?: string;
}
