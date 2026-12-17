import { defineConfig } from 'vitest/config';

// Couverture des modules métier, de validation et de persistance (AUD-23) : seuil de 90 %.
// L'interface (composants, pages) est couverte par les tests navigateur (npm run test:browser).
// Une seule configuration pour tous les espaces de travail (V0.3.1.0). backend/src/server.ts
// (point d'entrée, écoute réseau) est vérifié par le test de démarrage du serveur compilé.
// Depuis V0.3.3.0, Azurite (en mémoire, 127.0.0.1) est démarré pour les tests d'intégration.
export default defineConfig({
  test: {
    globalSetup: ['backend/scripts/vitest-azurite.mjs'],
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
        'backend/src/persistence.ts',
        'backend/src/storage/partitionStore.ts',
        'backend/src/storage/memoryPartition.ts',
        'backend/src/storage/azurePartition.ts',
        'backend/src/storage/mutex.ts',
        'backend/src/configuration/model.ts',
        'backend/src/configuration/entities.ts',
        'backend/src/configuration/repository.ts',
        'backend/src/configuration/service.ts',
        'backend/src/configuration/routes.ts',
        'backend/src/planning/repository.ts',
        'backend/src/planning/model.ts',
        'backend/src/planning/service.ts',
        'backend/src/planning/routes.ts',
        'backend/src/revenues/service.ts',
        'backend/src/revenues/routes.ts',
        'backend/src/assets/image.ts',
        'backend/src/storage/blobStore.ts',
        'backend/src/backups/document.ts',
        'backend/src/backups/service.ts',
        'backend/src/backups/routes.ts',
        'backend/src/jobs/scheduler.ts',
      ],
      reporter: ['text', 'html'],
      // Seuil appliqué à chaque fichier, pas seulement en moyenne.
      thresholds: { lines: 90, statements: 90, functions: 90, branches: 90, perFile: true },
    },
  },
});
