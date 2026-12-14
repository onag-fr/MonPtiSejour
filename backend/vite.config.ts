/**
 * Construction du backend (V0.3.2.0, décision du propriétaire) : Vite en mode SSR regroupe le
 * code du backend, de `shared` et des dépendances d'exécution (Express, Helmet, Zod) en un seul
 * fichier `dist/server.js`, sans node_modules ni lien symbolique dans le paquet déployé.
 * OpenTelemetry, qui ne supporte pas le regroupement, sera traité à part (POC, V0.3.6.0).
 */
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    ssr: 'src/server.ts',
    outDir: 'dist',
    emptyOutDir: true,
    target: 'node24',
    minify: false,
    rollupOptions: {
      output: {
        format: 'es',
        entryFileNames: 'server.js',
        // Les dépendances CommonJS regroupées (Express) appellent require() : fourni en ESM.
        banner:
          "import { createRequire as __monptisejourCreateRequire } from 'node:module';\n" +
          'const require = __monptisejourCreateRequire(import.meta.url);',
      },
    },
  },
  ssr: { noExternal: true, target: 'node' },
});
