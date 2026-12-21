import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    fileParallelism: false,
    maxWorkers: 1,
    include: ['tests/*.test.ts'],
    exclude: ['tests/tmp-*.test.ts'],
    environment: 'node',
    reporters: ['default'],
  },
});