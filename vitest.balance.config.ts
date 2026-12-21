import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    fileParallelism: false,
    maxWorkers: 1,
    include: ['tests/balance/**/*.test.ts'],
    environment: 'node',
    testTimeout: 300_000,
    reporters: ['default'],
  },
});