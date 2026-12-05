import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

export default [
  { ignores: ['dist/**', 'node_modules/**', 'coverage/**'] },
  {
    ...js.configs.recommended,
    files: ['scripts/**/*.cjs'],
    languageOptions: { globals: globals.node },
  },
  ...tseslint.configs.recommended.map((config) => ({ ...config, files: ['src/**/*.{ts,tsx}'] })),
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  {
    // AUD-09 : paramètres passés explicitement (contexte React, arguments des fonctions métier).
    // La variable globale ne subsiste que comme repli des scripts historiques.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/domain.ts', 'src/sectionExport.ts', 'src/settings.ts', 'src/**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/settings'],
              importNames: ['settings', 'applySettings'],
              message: 'Utiliser useSettings() et passer les paramètres explicitement (AUD-09).',
            },
          ],
        },
      ],
    },
  },
];
