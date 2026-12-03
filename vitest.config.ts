import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    clearMocks: true,
    include: ['src/**/*.test.{ts,js}'],

    coverage: {
      reporter: [
        ['lcov', { projectRoot: './src' }],
        ['json', { file: 'coverage.json' }],
        'json-summary',
        ['text'],
      ],
      include: ['src/**'],
    },

    environment: 'jsdom',

    exclude: [...configDefaults.exclude, '.history'],
    globals: true,
  },
});
