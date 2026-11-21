// ESLint with type information, from the Forge checks template.
// Before installing, check the current setup on https://typescript-eslint.io/getting-started/typed-linting/
// Needs (with the owner's yes): eslint, @eslint/js, typescript-eslint as devDependencies.
// package.json scripts:  "lint": "eslint . --max-warnings 0",  "typecheck": "tsc --noEmit"
import eslint from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  { ignores: ['dist/', 'build/', '.next/', 'coverage/', 'node_modules/'] },
  eslint.configs.recommended,
  tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    // A disable comment that no longer hides anything is itself an error.
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      // T2: `any` switches the type checker off for everything it touches.
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/ban-ts-comment': ['error', { 'ts-expect-error': 'allow-with-description', 'ts-ignore': true, 'ts-nocheck': true }],
      // T3: a promise nobody waits for hides its error.
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      // The unsafe-* family catches `any` that leaks in from libraries and JSON.
      '@typescript-eslint/no-unsafe-assignment': 'error',
      '@typescript-eslint/no-unsafe-call': 'error',
      '@typescript-eslint/no-unsafe-member-access': 'error',
      '@typescript-eslint/no-unsafe-return': 'error',
      '@typescript-eslint/no-unsafe-argument': 'error',
      // S12: no leftovers.
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      eqeqeq: 'error',
    },
  },
);
