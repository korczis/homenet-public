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
  // `?.`: during a full-page navigation document.body is briefly null; the predicate must return
  // false and keep polling, never throw (a throw aborts waitForFunction and logs a console error).
  await page.waitForFunction(() => document.body?.dataset.ready === 'true');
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

// What is wrong with the graph `id` as drawn: names too small or cut, nodes over each other or
// outside the box, an icon that is not round, a label of a link over a node, a name or another label.
export const faults = (page, id) => page.evaluate((g) => {
  const h = window.__graphs[g];
  const box = document.getElementById(g).getBoundingClientRect();
  const ids = h.nodes();
  const out = ids.flatMap((n) => {
    const name = document.querySelector(`#${g} [data-graph-node="${CSS.escape(n)}"] [data-graph-label]`);
    const px = parseFloat(getComputedStyle(name).fontSize) * (name.getBoundingClientRect().height / name.offsetHeight);
    const b = h.box(n);
    const icon = document.querySelector(`#${g} [data-graph-node="${CSS.escape(n)}"] .rounded-full > .rounded-full`)?.getBoundingClientRect();
    return [
      ...(icon && Math.abs(icon.width / icon.height - 1) > 0.1 ? [`${n}: not round`] : []),
      ...(px < 12 ? [`${n}: name at ${px.toFixed(1)} px`] : []),
      ...(name.getBoundingClientRect().bottom > b.bottom + 1 || name.scrollWidth > name.clientWidth + 1 ? [`${n}: name cut`] : []),
      ...(b.x < box.x - 1 || b.right > box.right + 1 || b.y < box.y - 1 || b.bottom > box.bottom + 1 ? [`${n}: outside`] : []),
    ];
  });
  const hit = (a, b) => a.x < b.right - 1 && b.x < a.right - 1 && a.y < b.bottom - 1 && b.y < a.bottom - 1;
  const labels = [...document.querySelectorAll(`#${g} [data-edge-label]`)].map((l) => [l.textContent, l.getBoundingClientRect()]);
  // two pixels of grace: a line box is taller than its letters
  const on = (a, b) => a.x < b.right - 2 && b.x < a.right - 2 && a.y < b.bottom - 2 && b.y < a.bottom - 2;
  out.push(...labels.flatMap(([t, r], i) => [
    ...ids.filter((n) => [...document.querySelectorAll(`#${g} [data-graph-node="${CSS.escape(n)}"] > span`)].some((s) => on(r, s.getBoundingClientRect()))).map((n) => `label ${t} on ${n}`),
    ...labels.slice(i + 1).filter(([, q]) => on(r, q)).map(([u]) => `label ${t} on label ${u}`),
  ]));
  return [...out, ...ids.flatMap((a, i) => ids.slice(i + 1).filter((b) => hit(h.box(a), h.box(b))).map((b) => `${a} over ${b}`))];
}, id);

// The links of a graph drawn through the icon or the name of a node that is not their end, from the
// routes as drawn and the nodes as the browser laid them out: a reader cannot follow such a line.
export const behind = (page, id) => page.evaluate((g) => {
  const h = window.__graphs[g];
  const things = h.nodes().map((n) => [n, [...document.querySelectorAll(`#${g} [data-graph-node="${CSS.escape(n)}"] > span`)].map((s) => s.getBoundingClientRect())]);
  return h.edges().flatMap((e) => {
    const { source, target, points } = h.route(e);
    // a point every pixel along the route, a pixel inside the border counts
    const on = points.slice(1).flatMap((q, i) => {
      const p = points[i];
      const n = Math.ceil(Math.hypot(q.x - p.x, q.y - p.y));
      return Array.from({ length: n + 1 }, (_, k) => [p.x + ((q.x - p.x) * k) / (n || 1), p.y + ((q.y - p.y) * k) / (n || 1)]);
    });
    return things.filter(([n, rs]) => n !== source && n !== target && rs.some((r) => on.some(([x, y]) => x > r.left + 1 && x < r.right - 1 && y > r.top + 1 && y < r.bottom - 1)))
      .map(([n]) => `${source} to ${target} behind ${n}`);
  });
}, id);

// The links whose line left no ink on the canvas: the pixels around the middle of each are read
// back, because a canvas of no height passes every question about positions.
export const unpainted = (page, id) => page.evaluate((g) => {
  const h = window.__graphs[g];
  const layers = [...document.querySelectorAll(`#${g} [data-graph-canvas] canvas`)].map((c) => [c, c.getBoundingClientRect()]).filter(([, r]) => r.width && r.height);
  return h.edges().filter((e) => {
    const p = h.edgePoint(e);
    return !layers.some(([c, r]) => {
      const k = c.width / r.width;
      const around = c.getContext('2d').getImageData(Math.round((p.x - r.x - 7) * k), Math.round((p.y - r.y - 7) * k), Math.ceil(14 * k), Math.ceil(14 * k)).data;
      return around.some((v, i) => i % 4 === 3 && v > 0);
    });
  });
}, id);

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
