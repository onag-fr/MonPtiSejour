import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import './styles/index.css';
import { defaults } from '@monptisejour/shared/settings';
import { SCHEMA_VERSION } from '@monptisejour/shared/migrations';
import { createLocalStorageRepository } from './repositories/localStorageRepository';
import { type DataSource, localDataSource } from './repositories/dataSource';
import { apiDataSource } from './repositories/apiDataSource';
import { createApiClient } from './api/client';
import { SettingsContext } from './app/SettingsContext';
import { App } from './app/App';
import { DATA_SOURCE, DEMO_MODE, DEMO_STORAGE_KEY, SERVER_STORAGE_KEY, demoData } from './app/mode';
import { RecoveryScreen } from './components/RecoveryScreen';

const root = createRoot(document.getElementById('root')!);
// Démonstration : données fictives et stockage distinct ; sinon installation vide (AUD-05).
// Mode `api` : réservations sous une clé distincte jusqu'en 0.4.3 (V0.4.2.0, D2).
const repository = createLocalStorageRepository(
  undefined,
  undefined,
  DEMO_MODE
    ? { key: DEMO_STORAGE_KEY, initial: demoData }
    : DATA_SOURCE === 'api'
      ? { key: SERVER_STORAGE_KEY }
      : {},
);
// Mode `api` (V0.4.1.0, D3) : surveillance du serveur ; paramètres sur le serveur (V0.4.2.0).
const server = DATA_SOURCE === 'api' ? createApiClient() : undefined;
const source: DataSource = server ? apiDataSource(server, repository) : localDataSource(repository);

// Chargement (asynchrone depuis V0.4.1.0) : aussitôt remplacé en mode local.
root.render(
  <main>
    <p className="muted" role="status">
      Chargement…
    </p>
  </main>,
);

async function start() {
  const loaded = await source.load();
  if (loaded.ok) {
    const { data, raw, from } = loaded;
    // Copie de sécurité des données au format précédent avant leur première réécriture.
    if (raw && from < SCHEMA_VERSION) repository.preserveBeforeMigration(raw, from);
    // Routeur de données : nécessaire à la protection des modifications (useBlocker, AUD-21).
    const router = createBrowserRouter([
      { path: '*', element: <App initial={data} source={source} server={server} /> },
    ]);
    root.render(<RouterProvider router={router} />);
  } else if (loaded.server) {
    // Serveur injoignable ou session refusée : rien n'est écrit, nouvel essai par rechargement.
    root.render(
      <main>
        <div className="notice" role="alert">
          <p>{loaded.message}</p>
          <button type="button" onClick={() => location.reload()}>
            Réessayer
          </button>
        </div>
      </main>,
    );
  } else {
    // Données illisibles : aucune écriture, accès à l'export, à la restauration et à la réinitialisation.
    root.render(
      <SettingsContext.Provider value={defaults}>
        <RecoveryScreen failure={loaded} repository={repository} />
      </SettingsContext.Provider>,
    );
  }
}

void start();
