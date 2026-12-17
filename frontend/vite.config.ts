/**
 * Configuration Vite du frontend (V0.3.2.0). En développement, les appels à /api sont redirigés
 * vers le backend local (npm run dev:api, port 3000) : même origine, comme en production.
 *
 * Mode `server` (V0.4.1.0, décision D3) : build et serveur de développement en mode `api`
 * (VITE_DATA_SOURCE=api), pour `npm run dev:full`, le paquet et les tests navigateur en mode
 * serveur. Les autres modes (normal, démonstration) sont inchangés.
 */
import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  server: { proxy: { '/api': 'http://localhost:3000' } },
  define: mode === 'server' ? { 'import.meta.env.VITE_DATA_SOURCE': JSON.stringify('api') } : {},
}));
