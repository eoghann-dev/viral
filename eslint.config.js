import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';
import globals from 'globals';

export default tseslint.config(
  {
    ignores: [
      'site/**',
      '**/dist/**',
      '**/coverage/**',
      '**/node_modules/**',
      'VIRAL-Knowledge/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['client/**/*.ts', 'editor/**/*.ts'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['*.js', 'scripts/**/*.js', '**/*.config.{js,ts}'],
    languageOptions: { globals: globals.node },
  },
  {
    // NFR 1: the rules engine stays free of rendering, DOM, and network code.
    files: ['engine/src/**/*.ts'],
    ignores: ['engine/src/**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['three', 'three/*'], message: 'engine/ must not import Three.js (NFR 1).' },
            {
              group: ['node:*', 'ws', 'http', 'https', 'net'],
              message: 'engine/ must not import Node or network modules (NFR 1).',
            },
          ],
        },
      ],
    },
  },
  prettier,
);
