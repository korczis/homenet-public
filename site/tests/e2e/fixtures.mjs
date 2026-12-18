// A `page` that records V8 coverage of the site's own JavaScript chunks (local runs only) and
// fails the test on any console error or uncaught exception, plus the helpers every spec shares:
// open a page and wait until it is hydrated, click a graph node, maximize a frame, flip the theme.
import { test as base, expect } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { readDocs } from '../../src/lib/docs-source.mjs';
import { docIndex } from '../../src/lib/routes.mjs';
import { slim } from '../../scripts/e2e-coverage.mjs';

export const LIVE = Boolean(process.env.BASE_URL);
export const RAW = join(import.meta.dirname, '../../coverage/e2e/raw');

// The public data the site is built from, for tests that compare the page with it.
export const data = JSON.parse(readFileSync(new URL('../../../public/homenet.json', import.meta.url), 'utf8'));
export const eco = JSON.parse(readFileSync(new URL('../../../public/ecosystem.json', import.meta.url), 'utf8'));
// The documents' index (data/docs.json): documents are entities of the kind `doc`.
export const docs = docIndex(readDocs(new URL('../../..', import.meta.url).pathname));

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
// build ships are kept, each with a hash of its text instead of the text, which the export already
// holds; scripts/e2e-coverage.mjs reads it back and maps it to the sources.
export async function save(page, again = true) {
  if (LIVE) return;
  const entries = (await page.coverage.stopJSCoverage()).filter((e) => /\/_next\/static\/chunks\/.+\.js$/.test(e.url));
  mkdirSync(RAW, { recursive: true });
  writeFileSync(join(RAW, `${randomUUID()}.json`), JSON.stringify(entries.map(slim)));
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

// The commit the site under test serves (its revision.txt), past any cache. served.setup.mjs
// reads it before the first test and records it in SERVED_AT_START, in the run's output folder;
// served.teardown.mjs reads it again after the last test and voids the run when it changed.
export const SERVED_AT_START = 'served-at-start.txt';
export async function servedCommit(request) {
  const res = await request.get(`revision.txt?nocache=${Date.now()}`);
  expect(res.ok(), `revision.txt: HTTP ${res.status()}`).toBe(true);
  return (await res.text()).trim();
}

// Where a link leads, as a file under the base ('index.html' for the base itself), or null when
// it leaves the site: another origin, or a path outside the base on the same host.
export function siteFile(href, baseURL) {
  const base = new URL(baseURL);
  const u = new URL(href, base);
  if (u.origin !== base.origin || !u.pathname.startsWith(base.pathname)) return null;
  return decodeURIComponent(u.pathname.slice(base.pathname.length)) || 'index.html';
}

// Bring a graph into view and wait until it is drawn: its library loads only when it comes near
// the viewport (components/viz/Graph.client.tsx).
export async function drawn(page, graph) {
  await page.locator(`#${graph}`).scrollIntoViewIfNeeded();
  await page.waitForFunction((g) => document.getElementById(g).dataset.synced === 'true', graph);
}

// Click a node of a graph (components/viz/Graph.client.tsx): it is an element on the page, so
// a plain click reaches it wherever the arrangement put it.
export async function clickNode(page, graph, id) {
  await page.locator(`#${graph} [data-graph-node="${id}"]`).click();
}

// Click an edge of a graph at the middle of its line, where the renderer's handle says it is.
export async function clickEdge(page, graph, id) {
  await page.locator(`#${graph}`).scrollIntoViewIfNeeded();
  await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
  const p = await page.evaluate(([g, e]) => window.__graphs[g].edgePoint(e), [graph, id]);
  await page.mouse.click(p.x, p.y);
}

// The ids a graph marks with `mark` (nodes, edges or both), from its renderer-neutral handle.
export const marked = (page, graph, mark, of) => page.evaluate(([g, m, o]) => window.__graphs[g].marked(m, o), [graph, mark, of]);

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
