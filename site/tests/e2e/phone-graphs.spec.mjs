// Every graph is readable the moment it opens, on a 390 px phone and on a 1440 px desktop, in a
// real browser: each node's name is drawn at 12 px or more, whole, no node overlaps another, and no
// label of a link covers a node or another label. The views are found by opening every story page
// (PAGES, the route table's) and every layout a view offers; the source says how many there are,
// and how many offer layouts, so a view or a layout this walk does not reach fails it.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect, open, drawn, save } from './fixtures.mjs';
import { PAGES } from '../../src/lib/site.mjs';

const COMPONENTS = new URL('../../components/pages/', import.meta.url).pathname;
const SOURCES = readdirSync(COMPONENTS, { recursive: true }).filter((f) => f.endsWith('.tsx'))
  .map((f) => readFileSync(join(COMPONENTS, f), 'utf8')).filter((s) => s.includes('viz/Graph.client'));
const ids = (sources) => sources.flatMap((s) => [...s.matchAll(/<Graph id="([^"]+)"/g)].map((m) => m[1])).sort();
const VIEWS = ids(SOURCES);
const WITH_LAYOUTS = ids(SOURCES.filter((s) => /LAYOUTS\b/.test(s)));

// What is wrong with the graph `id` as drawn: names too small or cut, nodes over each other or
// outside the box.
const faults = (page, id) => page.evaluate((g) => {
  const h = window.__graphs[g];
  const box = document.getElementById(g).getBoundingClientRect();
  const ids = h.nodes();
  const out = ids.flatMap((n) => {
    const name = document.querySelector(`#${g} [data-graph-node="${CSS.escape(n)}"] [data-graph-label]`);
    const px = parseFloat(getComputedStyle(name).fontSize) * (name.getBoundingClientRect().height / name.offsetHeight);
    const b = h.box(n);
    return [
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

// Opens every page and reads every graph on it, in each of its layouts, as the arrangement `variant`.
async function everyGraph(page, variant) {
  const seen = [];
  const laidOut = [];
  for (const { file } of PAGES) {
    await open(page, file);
    for (const id of await page.locator('[data-graph]').evaluateAll((els) => els.map((e) => e.id))) {
      seen.push(id);
      await drawn(page, id);
      await expect.poll(() => page.evaluate((g) => window.__graphs[g].variant, id)).toBe(variant);
      await expect.poll(() => faults(page, id), `${id} on ${file}`).toEqual([]);
      const layouts = page.locator(`[data-frame="${id}"]`).getByLabel('Layout');
      if (!await layouts.count()) continue;
      laidOut.push(id);
      for (const v of await layouts.locator('option').evaluateAll((os) => os.map((o) => o.value))) {
        await layouts.selectOption(v);
        await expect.poll(() => faults(page, id), `${id} as ${v} on ${file}`).toEqual([]);
      }
    }
    await save(page);
  }
  expect(VIEWS.length).toBeGreaterThan(0);
  expect(WITH_LAYOUTS.length).toBeGreaterThan(0);
  expect(seen.sort()).toEqual(VIEWS);
  expect(laidOut.sort()).toEqual(WITH_LAYOUTS);
}

test('on a 1440 px desktop every graph of every page has names of 12 px or more, whole and apart', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await everyGraph(page, 'wide');
});

test.describe('graphs on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('every graph of every page opens with names of 12 px or more, whole and apart', async ({ page }) => {
    test.setTimeout(120_000);
    await everyGraph(page, 'narrow');
  });

  test('a maximized graph keeps its names readable and scrolls in its frame', async ({ page }) => {
    await open(page, 'ecosystem.html?max=eco-graph');
    await expect.poll(() => page.evaluate(() => window.__graphs?.['eco-graph']?.variant)).toBe('narrow');
    const sizes = () => page.locator('#eco-graph [data-graph-label]').evaluateAll((els) => Math.min(...els.map((e) => parseFloat(getComputedStyle(e).fontSize) * (e.getBoundingClientRect().height / e.offsetHeight))));
    await expect.poll(sizes).toBeGreaterThanOrEqual(12);
    const last = page.locator('#eco-graph [data-graph-node]').last();
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport();
  });
});
