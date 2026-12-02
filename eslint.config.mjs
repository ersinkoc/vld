import { oxogConfig } from './eslint.base.mjs';

export default [
  ...oxogConfig(),
  {
    files: ['src/**/*.ts'],
    rules: {
      // Repo policy kept from the 3.x config: validators take and return
      // arbitrary input typed `any` by design.
      '@typescript-eslint/no-explicit-any': 'off',
      // Consequence of the above: these rules flag every use of those `any`
      // values (about 2000 sites), which is what a validator does with input.
      // Typing them `unknown` would change the public declarations.
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/no-empty-function': 'off',
      // Attaching `cause` would change the error objects this library returns
      // (VldError shapes are part of the Zod-compatible contract).
      'preserve-caught-error': 'off',
      'no-console': 'warn',
      'no-debugger': 'error',
    },
  },
  {
    // Console output is these modules' job (CLI, logger, event emitter debugging).
    files: [
      'src/cli/**/*.ts',
      'src/compat/emitter.ts',
      'src/kernel.ts',
      'src/locales/lazy.ts',
      'src/logger.ts',
    ],
    rules: { 'no-console': 'off' },
  },
  {
    files: ['tests/**/*.ts'],
    rules: {
      // Type tests bind schemas only to read `typeof schema`; unused locals are
      // already enforced by tsc (noUnusedLocals via tsconfig.test.json).
      '@typescript-eslint/no-unused-vars': 'off',
      // Type-level tests assert inferred types through casts
      // (`'' as unknown as Infer<typeof schema>`); "unnecessary" is the point.
      '@typescript-eslint/no-unnecessary-type-assertion': 'off',
      // Error-handling tests throw non-Error values (strings, objects) on purpose,
      // and error-map tests interpolate issue fields typed `unknown`.
      '@typescript-eslint/only-throw-error': 'off',
      '@typescript-eslint/restrict-template-expressions': 'off',
    },
  },
];
