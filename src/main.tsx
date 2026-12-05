import { createRoot } from 'react-dom/client';
import './styles.css';
import { defaults } from './settings';
import { SCHEMA_VERSION } from './migrations';
import { createLocalStorageRepository } from './repositories/localStorageRepository';
import { SettingsContext } from './app/SettingsContext';
import { App } from './app/App';
import { RecoveryScreen } from './components/RecoveryScreen';

const root = createRoot(document.getElementById('root')!);
const repository = createLocalStorageRepository();
const start = repository.load();
if (start.ok) {
  const { data, raw, from } = start;
  // Copie de sécurité des données au format précédent avant leur première réécriture.
  if (raw && from < SCHEMA_VERSION) repository.preserveBeforeMigration(raw, from);
  root.render(<App initial={data} repository={repository} />);
} else {
  // Données illisibles : aucune écriture, accès à l'export, à la restauration et à la réinitialisation.
  root.render(
    <SettingsContext.Provider value={defaults}>
      <RecoveryScreen failure={start} repository={repository} />
    </SettingsContext.Provider>,
  );
}
