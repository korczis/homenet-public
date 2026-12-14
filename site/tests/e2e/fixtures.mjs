// A `page` that records V8 coverage of the site's own JavaScript chunks (local runs only) and
// fails the test on any console error or uncaught exception, plus the helpers every spec shares:
// open a page and wait until it is hydrated, click a graph node, maximize a frame, flip the theme.
import { test as base, expect } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

export const LIVE = Boolean(process.env.BASE_URL);
export const RAW = join(import.meta.dirname, '../../coverage/e2e/raw');

// The public data the site is built from, for tests that compare the page with it.
export const data = JSON.parse(readFileSync(new URL('../../../public/homenet.json', import.meta.url), 'utf8'));
export const eco = JSON.parse(readFileSync(new URL('../../../public/ecosystem.json', import.meta.url), 'utf8'));

export const test = base.extend({
  page: async ({ page }, use, info) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(`${e}\n${e.stack}`));
    page.on('console', (m) => { if (m.type() === 'error' && !info.annotations.some((a) => a.type === 'expect-errors')) errors.push(m.text()); });
    if (!LIVE) await page.coverage.startJSCoverage({ resetOnNavigation: false });
    await use(page);
    await save(page, false);
    expect(errors, 'console errors').toEqual([]);
  },
});

export { expect };

// V8 drops the counts of a document's scripts when the page navigates away, so the coverage
// is saved before every navigation and recording starts again. Only the Next.js chunks the
// build ships are kept; scripts/e2e-coverage.mjs maps them back to the sources.
export async function save(page, again = true) {
  if (LIVE) return;
  const entries = (await page.coverage.stopJSCoverage()).filter((e) => /\/_next\/static\/chunks\/.+\.js$/.test(e.url));
  mkdirSync(RAW, { recursive: true });
  writeFileSync(join(RAW, `${randomUUID()}.json`), JSON.stringify(entries));
  if (again) await page.coverage.startJSCoverage({ resetOnNavigation: false });
}

// Hydrated: every client component above the Ready marker has mounted.
export async function ready(page) {
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
}

export async function open(page, path) {
  await save(page);
  await page.goto(path);
  await ready(page);
}

export async function reload(page) {
  await save(page);
  await page.reload();
  await ready(page);
}

export const query = (page) => new URL(page.url()).searchParams;

// Click a Cytoscape node where it is drawn on the canvas.
export async function clickNode(page, graph, id) {
  // Scroll first and let the scroll events be delivered: Cytoscape maps a click through the
  // container offset it cached at the last scroll.
  await page.locator(`#${graph}`).scrollIntoViewIfNeeded();
  await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
  const p = await page.evaluate(([g, n]) => window.__graphs[g].getElementById(n).renderedPosition(), [graph, id]);
  await page.locator(`#${graph}`).click({ position: { x: p.x, y: p.y } });
}

// The page coordinates of a data point of a chart, from ECharts' own coordinate conversion.
export async function point(page, id, finder, value) {
  await page.locator(`#${id}`).scrollIntoViewIfNeeded();
  const [x, y] = await page.evaluate(([i, f, v]) => window.__charts[i].convertToPixel(f, v), [id, finder, value]);
  const box = await page.locator(`#${id}`).boundingBox();
  return { x: box.x + x, y: box.y + y };
}

// Maximize a frame with its button: it fills the viewport, the address says so, the rest is
// inert; Escape restores it, clears the address and returns the focus to the button.
export async function maximizeAndEscape(page, id) {
  const button = page.locator(`[data-maximize="${id}"]`);
  await button.click();
  await expect(page.locator(`#frame-${id}`)).toHaveClass(/viz-max/);
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  expect(query(page).get('max')).toBe(id);
  await expect(page.locator('nav').first()).toHaveAttribute('inert', '');
  const box = await page.locator(`#${id}`).boundingBox();
  expect(box.width).toBeGreaterThan(page.viewportSize().width * 0.9);
  await page.keyboard.press('Escape');
  await expect(page.locator(`#frame-${id}`)).not.toHaveClass(/viz-max/);
  expect(query(page).has('max')).toBe(false);
  await expect(button).toBeFocused();
}

export async function toggleTheme(page) {
  const dark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
  await page.locator('#theme-toggle').click();
  await expect(page.locator('html')).toHaveClass(dark ? /^(?!.*dark)/ : /dark/);
}
