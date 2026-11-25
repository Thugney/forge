// ESLint with type information, from the Forge checks template.
// Before installing, check the current setup on https://typescript-eslint.io/getting-started/typed-linting/
// Needs (with the owner's yes): eslint, @eslint/js, typescript-eslint as devDependencies.
// For TypeScript 7 or newer, typescript-eslint cannot run: use .oxlintrc.json instead (skill checks, part 3).
// package.json scripts:  "lint": "node scripts/lint-ratchet.mjs" (counts warnings too; new findings fail),
// or "lint": "eslint . --max-warnings 0" in a project with no old findings.  "typecheck": "tsc --noEmit"
import eslint from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  // The Forge check scripts are plain JavaScript tools, tested in Forge; linting them with type rules only adds noise.
  { ignores: ['dist/', 'build/', '.next/', 'coverage/', 'node_modules/', 'scripts/lint-ratchet.mjs', 'scripts/size-ratchet.mjs', 'scripts/ratchet-common.mjs', 'scripts/install-hooks.mjs'] },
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
