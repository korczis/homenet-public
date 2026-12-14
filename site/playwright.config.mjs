// End-to-end tests in a real browser. Locally and in CI they run against the static export out/
// served under the Pages base path; with BASE_URL set they run against production.
import { defineConfig, devices } from '@playwright/test';
import { BASE_PATH } from './src/lib/deploy.mjs';

const PORT = 4173;
const live = process.env.BASE_URL;

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 45_000,
  retries: live ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: live || `http://localhost:${PORT}${BASE_PATH}/`,
    trace: 'retain-on-failure',
    // The offline service worker would answer every request of a page once it took over, and
    // page.route() does not see requests a service worker makes: every spec runs without it,
    // and tests/e2e/offline.spec.mjs allows it to test the worker itself.
    serviceWorkers: 'block',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: live ? undefined : {
    command: `node scripts/serve.mjs --port ${PORT} --dir out --base ${BASE_PATH}/`,
    url: `http://localhost:${PORT}${BASE_PATH}/`,
    reuseExistingServer: false,
  },
});
