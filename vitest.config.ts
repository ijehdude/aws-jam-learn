import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: { alias: { '@': path.resolve(process.cwd()) } },
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      // AD3 — pure cores carry a 100% line-coverage requirement.
      include: [
        'lib/grading/**/*.ts',
        'lib/mastery/**/*.ts',
        'lib/srs/**/*.ts',
        'lib/forge/**/*.ts',
      ],
      thresholds: { lines: 100, functions: 100, statements: 100, branches: 95 },
    },
  },
});
