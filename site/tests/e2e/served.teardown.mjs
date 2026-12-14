// The served commit, read again after the last test (the Playwright teardown project `void` in
// playwright.config.mjs): when revision.txt names another commit than it did at the start,
// production redeployed during the run, the tests saw two builds, and the run is void (it fails,
// whatever the other tests said). Rerun the check against the build that is served now.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect } from '@playwright/test';
import { SERVED_AT_START, servedCommit } from './fixtures.mjs';

test('the served commit did not change during the run', async ({ request }, info) => {
  const file = join(info.project.outputDir, SERVED_AT_START);
  test.skip(!existsSync(file), 'the start was not read: the setup project failed and says why');
  const start = readFileSync(file, 'utf8').trim();
  const end = await servedCommit(request);
  expect(end, `void: production redeployed during the run (${start} at the start, ${end} at the end); rerun the check`).toBe(start);
});
