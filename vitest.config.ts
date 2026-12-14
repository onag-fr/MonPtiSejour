import { defineConfig } from 'vitest/config';

// Couverture des modules métier, de validation et de persistance (AUD-23) : seuil de 90 %.
// L'interface (composants, pages) est couverte par les tests navigateur (npm run test:browser).
// Une seule configuration pour tous les espaces de travail (V0.3.1.0). backend/src/server.ts
// (point d'entrée, écoute réseau) est vérifié par le test de démarrage du serveur compilé ;
// backend/src/azureStorageProbe.ts (accès réel à Azure) est exercé pendant le POC Azure.
export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      include: [
        'shared/src/domain.ts',
        'shared/src/finance.ts',
        'shared/src/money.ts',
        'shared/src/pricingForm.ts',
        'shared/src/revenue.ts',
        'frontend/src/revenueExport.ts',
        'shared/src/validation.ts',
        'shared/src/migrations.ts',
        'shared/src/dataContent.ts',
        'shared/src/limits.ts',
        'shared/src/ids.ts',
        'shared/src/clock.ts',
        'frontend/src/colors.ts',
        'shared/src/settings.ts',
        'frontend/src/sectionExport.ts',
        'frontend/src/repositories/localStorageRepository.ts',
        'shared/src/tableStorageModel.ts',
        'frontend/src/app/paths.ts',
        'backend/src/config.ts',
        'backend/src/contracts.ts',
        'backend/src/problem.ts',
        'backend/src/logger.ts',
        'backend/src/identity.ts',
        'backend/src/security.ts',
        'backend/src/app.ts',
        'backend/src/openapi.ts',
        'backend/src/telemetry.ts',
        'backend/src/pocDiagnostics.ts',
      ],
      reporter: ['text', 'html'],
      // Seuil appliqué à chaque fichier, pas seulement en moyenne.
      thresholds: { lines: 90, statements: 90, functions: 90, branches: 90, perFile: true },
    },
  },
});
