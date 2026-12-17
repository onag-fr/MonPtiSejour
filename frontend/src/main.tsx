import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import './styles/index.css';
import { apiDataSource } from './repositories/apiDataSource';
import { createApiClient } from './api/client';
import { App } from './app/App';

const root = createRoot(document.getElementById('root')!);
// Données sur le serveur (V0.4.2.0 à V0.4.6.0) : aucune donnée métier dans le navigateur.
const server = createApiClient();
const source = apiDataSource(server);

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
    // Routeur de données : nécessaire à la protection des modifications (useBlocker, AUD-21).
    const router = createBrowserRouter([
      { path: '*', element: <App initial={loaded.data} source={source} server={server} /> },
    ]);
    root.render(<RouterProvider router={router} />);
  } else {
    // Serveur injoignable, session refusée ou données illisibles : rien n'est écrit, nouvel
    // essai par rechargement.
    root.render(
      <main>
        <div className="notice" role="alert">
          <p>{loaded.message}</p>
          {!!loaded.details.length && (
            <ul>
              {loaded.details.slice(0, 10).map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
          )}
          <button type="button" onClick={() => location.reload()}>
            Réessayer
          </button>
        </div>
      </main>,
    );
  }
}

void start();
