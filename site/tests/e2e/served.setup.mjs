// The served commit, read before the first test (the Playwright setup project `served` in
// playwright.config.mjs): revision.txt must name the commit under test (EXPECT_COMMIT, when the
// production job pins it), and is recorded for served.teardown.mjs, which voids the run when
// production redeploys before the last test is over.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect } from '@playwright/test';
import { SERVED_AT_START, servedCommit } from './fixtures.mjs';

test('the served commit is read at the start and is the expected one', async ({ request }, info) => {
  const commit = await servedCommit(request);
  expect(commit, 'revision.txt names a commit').not.toBe('');
  if (process.env.EXPECT_COMMIT) expect(commit, 'production serves the commit under test').toBe(process.env.EXPECT_COMMIT);
  mkdirSync(info.project.outputDir, { recursive: true });
  writeFileSync(join(info.project.outputDir, SERVED_AT_START), `${commit}\n`);
});
