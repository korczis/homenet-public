// Every graph is readable the moment it opens, on a 390 px phone and on a 1440 px desktop, in a
// real browser: each node's name is drawn at 12 px or more, whole, no node overlaps another, and no
// label of a link covers a node or another label. The views are found by opening every story page
// (PAGES, the route table's) and every layout a view offers; the source says how many there are,
// and how many offer layouts, so a view or a layout this walk does not reach fails it.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect, open, drawn, faults, save } from './fixtures.mjs';
import { PAGES } from '../../src/lib/site.mjs';

const COMPONENTS = new URL('../../components/pages/', import.meta.url).pathname;
const SOURCES = readdirSync(COMPONENTS, { recursive: true }).filter((f) => f.endsWith('.tsx'))
  .map((f) => readFileSync(join(COMPONENTS, f), 'utf8')).filter((s) => s.includes('viz/Graph.client'));
const ids = (sources) => sources.flatMap((s) => [...s.matchAll(/<Graph id="([^"]+)"/g)].map((m) => m[1])).sort();
const VIEWS = ids(SOURCES);
const WITH_LAYOUTS = ids(SOURCES.filter((s) => /LAYOUTS\b/.test(s)));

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
