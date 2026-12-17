/**
 * Configuration Vite du frontend (V0.3.2.0). En développement, les appels à /api sont redirigés
 * vers le backend local (port 3000) : même origine, comme en production. Depuis V0.4.6.0, un seul
 * mode de données (le serveur) ; le mode `demo` n'ajoute que le bandeau et l'horloge fixe.
 */
import { defineConfig } from 'vite';

export default defineConfig({
  server: { proxy: { '/api': 'http://localhost:3000' } },
});
