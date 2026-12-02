// Managed by oxog-standard: edit it there and run `oxog-sync`.
// A repo's eslint.config.mjs is:
//
//   import { oxogConfig } from './eslint.base.mjs';
//   export default [...oxogConfig({ browser: true }), /* repo-only entries */];
//
// `npm run lint` covers `src` and `tests` (root config files such as
// tsup.config.ts are in no tsconfig project and are not linted).
// Disable a rule for one line only, with a reason:
//   // eslint-disable-next-line @typescript-eslint/no-explicit-any -- public plugin type
import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const JS_FILES = ['**/*.{js,mjs,cjs}'];
const TEST_FILES = [
  'tests/**/*.{ts,tsx,mts,cts,js,mjs,cjs}',
  '**/*.{test,spec}.{ts,tsx,mts,cts,js,mjs}',
];

/**
 * Shared ESLint flat config for @oxog packages: ESLint recommended plus
 * typescript-eslint recommended-type-checked, with relaxed type-safety rules in
 * tests (mocks and fixtures are untyped by nature).
 *
 * @param {object} [options]
 * @param {string[]} [options.project] tsconfig files that cover every linted TS file
 * @param {boolean} [options.browser] add browser globals (DOM packages)
 * @param {string[]} [options.ignores] extra ignore globs
 * @returns {import('typescript-eslint').ConfigArray}
 */
export function oxogConfig({
  project = ['./tsconfig.json', './tsconfig.test.json'],
  browser = false,
  ignores = [],
} = {}) {
  const env = { ...globals.node, ...globals.es2022, ...(browser ? globals.browser : {}) };
  return tseslint.config(
    {
      ignores: [
        'dist/**',
        'coverage/**',
        'website/**',
        'website-*/**',
        'node_modules/**',
        'examples/**',
        // Local audit evidence (prove_/verify_ scripts), excluded from git
        '.temp_files/**',
        // Consumer type fixtures import the package itself; check-package.mjs type-checks them
        'tests/package/**/*.{mts,cts}',
        ...ignores,
      ],
    },
    js.configs.recommended,
    ...tseslint.configs.recommendedTypeChecked,
    {
      languageOptions: {
        parserOptions: { project, tsconfigRootDir: process.cwd() },
        globals: env,
      },
      linterOptions: { reportUnusedDisableDirectives: 'error' },
      rules: {
        '@typescript-eslint/no-unused-vars': [
          'error',
          { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' },
        ],
        '@typescript-eslint/consistent-type-imports': [
          'error',
          { fixStyle: 'inline-type-imports' },
        ],
        // Libraries forward what callers' code threw, which is `unknown`
        '@typescript-eslint/prefer-promise-reject-errors': [
          'error',
          { allowThrowingUnknown: true },
        ],
        eqeqeq: ['error', 'smart'],
        // A timer handle read by a closure before its one assignment cannot be const
        'prefer-const': ['error', { ignoreReadBeforeAssign: true }],
        'no-var': 'error',
      },
    },
    {
      // CommonJS files use require() by definition
      files: ['**/*.cjs'],
      rules: { '@typescript-eslint/no-require-imports': 'off' },
    },
    {
      files: TEST_FILES,
      rules: {
        '@typescript-eslint/no-explicit-any': 'off',
        '@typescript-eslint/no-unsafe-assignment': 'off',
        '@typescript-eslint/no-unsafe-member-access': 'off',
        '@typescript-eslint/no-unsafe-call': 'off',
        '@typescript-eslint/no-unsafe-argument': 'off',
        '@typescript-eslint/no-unsafe-return': 'off',
        '@typescript-eslint/unbound-method': 'off',
        '@typescript-eslint/require-await': 'off',
        '@typescript-eslint/no-empty-function': 'off',
        // Fake servers and event emitters in tests take async handlers
        '@typescript-eslint/no-misused-promises': [
          'error',
          { checksVoidReturn: { arguments: false } },
        ],
      },
    },
    {
      // Plain JS files (configs, scripts, package smoke tests) are not type-checked;
      // last, so no earlier block turns a type-aware rule back on for them
      files: JS_FILES,
      ...tseslint.configs.disableTypeChecked,
      languageOptions: {
        ...tseslint.configs.disableTypeChecked.languageOptions,
        globals: env,
      },
    }
  );
}
