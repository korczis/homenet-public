// End-to-end tests in a real browser. Locally and in CI they run against the built dist/
// served under the Pages base path; with BASE_URL set they run against production.
import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const live = process.env.BASE_URL;

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 45_000,
  retries: live ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: live || `http://localhost:${PORT}/homenet-public/`,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: live ? undefined : {
    command: `node scripts/serve.mjs --port ${PORT} --dir dist --base /homenet-public/`,
    url: `http://localhost:${PORT}/homenet-public/`,
    reuseExistingServer: false,
  },
});
