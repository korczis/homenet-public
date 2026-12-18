// Unit tests: the shared model and route layer, the build and gate scripts, the MCP server, and
// every server component rendered through every route (react-dom/server). Every line they add
// is run. Client components (*.client.ts, *.client.tsx) run in the browser and are gated by the
// Playwright suite instead (tests/e2e/, scripts/e2e-coverage.mjs).
import { defineConfig } from 'vitest/config';

export default defineConfig({
  esbuild: { jsx: 'automatic' },
  test: {
    include: ['tests/unit/**/*.test.mjs'],
    testTimeout: 60_000,
    setupFiles: ['tests/unit/setup.mjs'],
    coverage: {
      provider: 'v8',
      include: [
        'src/**/*.{mjs,ts}', 'scripts/**/*.mjs', 'mcp/**/*.mjs', 'components/**/*.{ts,tsx}', 'app/**/*.tsx',
      ],
      exclude: ['**/*.client.{ts,tsx}'],
      reporter: ['text', 'json-summary', 'json'],
      reportsDirectory: 'coverage/unit',
      thresholds: { lines: 100, functions: 100, statements: 100 },
    },
  },
});
