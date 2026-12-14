import { defineConfig } from 'vitest/config';

// Couverture des modules métier, de validation et de persistance (AUD-23) : seuil de 90 %.
// L'interface (composants, pages) est couverte par les tests navigateur (npm run test:browser).
// Une seule configuration pour tous les espaces de travail (V0.3.1.0).
export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      include: [
        'frontend/src/domain.ts',
        'frontend/src/finance.ts',
        'frontend/src/money.ts',
        'frontend/src/pricingForm.ts',
        'frontend/src/revenue.ts',
        'frontend/src/revenueExport.ts',
        'frontend/src/validation.ts',
        'frontend/src/migrations.ts',
        'frontend/src/dataContent.ts',
        'frontend/src/limits.ts',
        'frontend/src/ids.ts',
        'frontend/src/clock.ts',
        'frontend/src/colors.ts',
        'frontend/src/settings.ts',
        'frontend/src/sectionExport.ts',
        'frontend/src/repositories/localStorageRepository.ts',
        'frontend/src/repositories/tableStorageModel.ts',
        'frontend/src/app/paths.ts',
      ],
      reporter: ['text', 'html'],
      // Seuil appliqué à chaque fichier, pas seulement en moyenne.
      thresholds: { lines: 90, statements: 90, functions: 90, branches: 90, perFile: true },
    },
  },
});
