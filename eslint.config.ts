import js from '@eslint/js';
import vitest from '@vitest/eslint-plugin';
import { defineConfig, globalIgnores } from 'eslint/config';
import compat from 'eslint-plugin-compat';
import importPlugin from 'eslint-plugin-import';
import prettier from 'eslint-plugin-prettier';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import tsdoc from 'eslint-plugin-tsdoc';
import globals from 'globals';
import tsLint from 'typescript-eslint';

export default defineConfig(
  globalIgnores(['coverage', 'dist', 'docs', '.history']),
  js.configs.recommended,
  tsLint.configs.recommendedTypeChecked,
  importPlugin.flatConfigs.recommended,
  importPlugin.flatConfigs.typescript,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },

    plugins: {
      prettier,
      'simple-import-sort': simpleImportSort,
      tsdoc,
    },

    rules: {
      'import/no-extraneous-dependencies': [
        'error',
        {
          devDependencies: [
            '*.config.ts',
            'src/__tests__/**',
            'src/__mocks__/**',
          ],
        },
      ],
      // TypeScript already reports the imports it cannot resolve.
      'import/no-unresolved': 'off',
      'prettier/prettier': 'error',
      'no-param-reassign': ['error', { props: true }],
      'simple-import-sort/exports': 'error',
      'simple-import-sort/imports': 'error',
      'tsdoc/syntax': 'warn',
    },
  },
  {
    files: ['src/**/*.ts'],
    ignores: ['src/__tests__/**', 'src/__mocks__/**'],
    extends: [compat.configs['flat/recommended']],
    languageOptions: {
      globals: globals.browser,
    },
  },
  {
    files: ['src/__tests__/**/*.ts', 'src/__mocks__/**/*.ts'],
    extends: [vitest.configs.recommended],
    languageOptions: {
      globals: { ...globals.browser, ...globals.vitest },
    },
    rules: {
      // __mocks__ holds a hand-written fake that the tests install, not a module mock.
      'vitest/no-mocks-import': 'off',
    },
  },
  {
    files: ['*.config.ts'],
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    files: ['**/*.{js,cjs,mjs}'],
    extends: [tsLint.configs.disableTypeChecked],
    languageOptions: {
      globals: globals.node,
    },
    rules: {
      // JavaScript files are documented with JSDoc, not TSDoc.
      'tsdoc/syntax': 'off',
    },
  },
  {
    files: ['**/*.cjs'],
    languageOptions: {
      sourceType: 'commonjs',
    },
  }
);
