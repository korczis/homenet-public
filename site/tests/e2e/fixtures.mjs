// A `page` that records V8 coverage of our own client modules (local runs only) and fails the
// test on any console error or uncaught exception.
import { test as base, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

export const LIVE = Boolean(process.env.BASE_URL);
export const RAW = join(import.meta.dirname, '../../coverage/e2e/raw');

export const test = base.extend({
  page: async ({ page }, use, info) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error' && !info.annotations.some((a) => a.type === 'expect-errors')) errors.push(m.text()); });
    if (!LIVE) await page.coverage.startJSCoverage({ resetOnNavigation: false });
    await use(page);
    await save(page, false);
    expect(errors, 'console errors').toEqual([]);
  },
});

export { expect };

// V8 drops the counts of a document's scripts when the page navigates away, so the coverage
// is saved before every navigation and recording starts again.
export async function save(page, again = true) {
  if (LIVE) return;
  const entries = (await page.coverage.stopJSCoverage()).filter((e) => /\/js\/(client|lib)\//.test(e.url));
  mkdirSync(RAW, { recursive: true });
  writeFileSync(join(RAW, `${randomUUID()}.json`), JSON.stringify(entries));
  if (again) await page.coverage.startJSCoverage({ resetOnNavigation: false });
}

export async function ready(page) {
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
}
