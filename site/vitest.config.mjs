// Unit tests for the build scripts and the shared model; every line they add is run.
// Browser code (src/client/) is covered by the Playwright suite instead (tests/e2e/).
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.mjs'],
    testTimeout: 60_000,
    coverage: {
      provider: 'v8',
      include: ['src/lib/**/*.mjs', 'scripts/**/*.mjs', 'mcp/**/*.mjs'],
      reporter: ['text', 'json-summary', 'json'],
      reportsDirectory: 'coverage/unit',
      thresholds: { lines: 100, functions: 100, statements: 100 },
    },
  },
});
