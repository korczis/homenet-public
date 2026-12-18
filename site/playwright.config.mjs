// End-to-end tests in a real browser. Locally and in CI they run against the static export out/
// served under the Pages base path; with BASE_URL set they run against production (the job
// `Verify production` of the pages workflow, `yarn e2e:production`).
//
// Every run is bracketed by the served commit: the setup project `served` reads revision.txt
// before the first test (and checks it against EXPECT_COMMIT when one is pinned); the teardown
// project `void` reads it again after the last test and fails the run when it changed, because
// the tests then saw two builds. The run passes on its exit code and its final failure list.
import { defineConfig, devices } from '@playwright/test';
import { BASE_PATH } from './src/lib/deploy.mjs';

// E2E_PORT lets two worktrees run their suites at once, each on its own port.
const PORT = Number(process.env.E2E_PORT) || 4173;
const live = process.env.BASE_URL;

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 45_000,
  retries: live ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: live || `http://localhost:${PORT}${BASE_PATH}/`,
    // Local and CI runs keep a screenshot of a failure, not a trace of every test: the traces took
    // 1.5 GB per run (measured 2026-12-18) and are deleted only at its end. To trace a failing
    // test, run it alone with `--trace on`. Production traces its one retry.
    trace: live ? 'on-first-retry' : 'off',
    screenshot: 'only-on-failure',
    // The offline service worker would answer every request of a page once it took over, and
    // page.route() does not see requests a service worker makes: every spec runs without it,
    // and tests/e2e/offline.spec.mjs allows it to test the worker itself.
    serviceWorkers: 'block',
  },
  projects: [
    { name: 'served', testMatch: /served\.setup\.mjs$/, teardown: 'void' },
    { name: 'void', testMatch: /served\.teardown\.mjs$/ },
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, dependencies: ['served'] },
  ],
  webServer: live ? undefined : {
    command: `node scripts/serve.mjs --port ${PORT} --dir out --base ${BASE_PATH}/`,
    url: `http://localhost:${PORT}${BASE_PATH}/`,
    reuseExistingServer: false,
  },
});
