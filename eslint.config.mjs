import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

export default [
  { ignores: ['**/dist/**', '**/dist-demo/**', '**/node_modules/**', '**/coverage/**'] },
  {
    ...js.configs.recommended,
    files: ['frontend/scripts/**/*.cjs'],
    languageOptions: { globals: globals.node },
  },
  {
    ...js.configs.recommended,
    files: ['frontend/scripts/**/*.mjs'],
    languageOptions: { globals: { ...globals.node, WebSocket: 'readonly' } },
  },
  ...tseslint.configs.recommended.map((config) => ({
    ...config,
    files: ['shared/src/**/*.ts', 'frontend/src/**/*.{ts,tsx}'],
  })),
  {
    files: ['shared/src/**/*.ts', 'frontend/src/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      // Un effet à corps-expression renvoie la valeur de l'expression, que React appelle comme
      // fonction de nettoyage : window.scrollTo renvoie une Promise dans les navigateurs récents
      // (« destroy is not a function », V0.2.8.3). Corps entre accolades obligatoire.
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "CallExpression[callee.name=/^use(Layout)?Effect$/] > ArrowFunctionExpression.arguments:first-child[body.type!='BlockStatement'][body.type!='ArrowFunctionExpression']",
          message: 'Écrire le corps de l’effet entre accolades (valeur de retour = nettoyage).',
        },
      ],
    },
  },
];
