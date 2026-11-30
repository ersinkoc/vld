import js from '@eslint/js';
import globals from 'globals';
import tsParser from '@typescript-eslint/parser';
import tsPlugin from '@typescript-eslint/eslint-plugin';

const ignoredPaths = ['dist/**', 'coverage/**', 'node_modules/**'];

export default [
  { ignores: ignoredPaths },
  { files: ['src/**/*.ts'], ...js.configs.recommended },
  ...tsPlugin.configs['flat/recommended'],
  {
    files: ['src/**/*.ts'],
    languageOptions: {
      ecmaVersion: 2020,
      sourceType: 'module',
      parser: tsParser,
      parserOptions: { project: './tsconfig.json' },
      globals: { ...globals.es2020, ...globals.node, ...globals.jest },
    },
    rules: {
      '@typescript-eslint/explicit-module-boundary-types': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/no-empty-function': 'off',
      // New in ESLint 10's recommended set. Attaching `cause` needs the
      // ES2022 ErrorOptions typings and would change the error objects this
      // library returns, so keep the pre-upgrade behaviour.
      'preserve-caught-error': 'off',
      'no-console': 'warn',
      'no-debugger': 'error',
    },
  },
  {
    files: ['tests/**/*.ts'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      parser: tsParser,
      parserOptions: { project: './tsconfig.test.json' },
      globals: { ...globals.es2021, ...globals.node, ...globals.jest },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      // Type tests bind schemas only to read `typeof schema`; unused locals are
      // already enforced by tsc (noUnusedLocals via tsconfig.test.json).
      '@typescript-eslint/no-unused-vars': 'off',
      // Tests load the CommonJS build and probe require() paths on purpose.
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
  {
    // Smoke scripts run against the installed package (scripts/check-package.mjs).
    files: ['tests/package/**/*.{mjs,cjs}'],
    languageOptions: { globals: { ...globals.node } },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    files: [
      'src/cli/**/*.ts',
      'src/compat/emitter.ts',
      'src/kernel.ts',
      'src/locales/lazy.ts',
      'src/logger.ts',
    ],
    rules: {
      'no-console': 'off',
    },
  },
];
