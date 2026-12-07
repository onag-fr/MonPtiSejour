import { defineConfig } from 'vitest/config';

// Couverture des modules métier, de validation et de persistance (AUD-23) : seuil de 90 %.
// L'interface (composants, pages) est couverte par les tests navigateur (npm run test:browser).
export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      include: [
        'src/domain.ts',
        'src/finance.ts',
        'src/money.ts',
        'src/pricingForm.ts',
        'src/revenue.ts',
        'src/revenueExport.ts',
        'src/validation.ts',
        'src/migrations.ts',
        'src/dataContent.ts',
        'src/limits.ts',
        'src/ids.ts',
        'src/clock.ts',
        'src/colors.ts',
        'src/settings.ts',
        'src/sectionExport.ts',
        'src/repositories/localStorageRepository.ts',
        'src/repositories/tableStorageModel.ts',
        'src/app/paths.ts',
      ],
      reporter: ['text', 'html'],
      // Seuil appliqué à chaque fichier, pas seulement en moyenne.
      thresholds: { lines: 90, statements: 90, functions: 90, branches: 90, perFile: true },
    },
  },
});
