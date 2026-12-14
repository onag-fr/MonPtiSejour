/**
 * Configuration Vite du frontend (V0.3.2.0). En développement, les appels à /api sont redirigés
 * vers le backend local (npm run dev:api, port 3000) : même origine, comme en production. Sans
 * effet sur le build (bundle identique) ; le frontend n'appelle pas encore l'API (V0.4.x).
 */
import { defineConfig } from 'vite';

export default defineConfig({
  server: { proxy: { '/api': 'http://localhost:3000' } },
});
