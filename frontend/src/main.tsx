import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import './styles/index.css';
import { defaults } from '@monptisejour/shared/settings';
import { SCHEMA_VERSION } from '@monptisejour/shared/migrations';
import { createLocalStorageRepository } from './repositories/localStorageRepository';
import { SettingsContext } from './app/SettingsContext';
import { App } from './app/App';
import { DEMO_MODE, DEMO_STORAGE_KEY, demoData } from './app/mode';
import { RecoveryScreen } from './components/RecoveryScreen';

const root = createRoot(document.getElementById('root')!);
// Démonstration : données fictives et stockage distinct ; sinon installation vide (AUD-05).
const repository = createLocalStorageRepository(
  undefined,
  undefined,
  DEMO_MODE ? { key: DEMO_STORAGE_KEY, initial: demoData } : {},
);
const start = repository.load();
if (start.ok) {
  const { data, raw, from } = start;
  // Copie de sécurité des données au format précédent avant leur première réécriture.
  if (raw && from < SCHEMA_VERSION) repository.preserveBeforeMigration(raw, from);
  // Routeur de données : nécessaire à la protection des modifications (useBlocker, AUD-21).
  const router = createBrowserRouter([
    { path: '*', element: <App initial={data} repository={repository} /> },
  ]);
  root.render(<RouterProvider router={router} />);
} else {
  // Données illisibles : aucune écriture, accès à l'export, à la restauration et à la réinitialisation.
  root.render(
    <SettingsContext.Provider value={defaults}>
      <RecoveryScreen failure={start} repository={repository} />
    </SettingsContext.Provider>,
  );
}
