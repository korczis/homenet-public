// Heavy libraries load on use, in a real browser: every story page (PAGES, the route table's
// story pages, never a typed list) is opened with its network recorded. Its first load (the
// scripts its HTML names) stays under the byte budget; a page whose visuals mount no chart and no
// graph downloads neither ECharts nor Cytoscape.js, and a page with them downloads
// exactly the libraries they are drawn with. An entity page whose graph is further down than the
// viewport downloads its library when the reader comes near. ECharts arriving after the theme changed draws once, with the
// new theme.
import { test, expect, open, drawn, data, LIVE } from './fixtures.mjs';
import { PAGES } from '../../src/lib/site.mjs';

// The most JavaScript a page may name in its HTML (its first load, decoded bytes); a library
// loaded on use (ECharts, Cytoscape.js, Mermaid, the SQL engine) is not part of it. Measured
// 2026-12-17: 821 KB on every page once ECharts (623 KB) and Cytoscape (438 KB) left the first
// load, 1.9 MB before. Raise it only with the reason in the commit.
export const FIRST_LOAD_JS = 900_000;

// How a library's chunk is recognised in a response body: a name only its own code carries.
export const LIBRARIES = {
  echarts: (body) => body.includes('registerPreprocessor'),
  cytoscape: (body) => body.includes('__________cytoscape_container'),
};

// Open a page and record every script response until it is hydrated and the network is idle:
// the bytes of the scripts its HTML names, and the libraries any script carried.
async function recorded(page, file) {
  const scripts = [];
  const seen = (r) => {
    if (r.request().resourceType() === 'script') scripts.push(r.body().then((b) => ({ url: r.url(), body: b.toString('utf8'), bytes: b.length }), () => null));
  };
  page.on('response', seen);
  await open(page, file);
  await page.waitForLoadState('networkidle');
  page.off('response', seen);
  const html = await (await page.request.get(file)).text();
  const named = new Set([...html.matchAll(/<script src="([^"]+)"/g)].map((m) => new URL(m[1], page.url()).href));
  const all = (await Promise.all(scripts)).filter(Boolean);
  const loaded = Object.keys(LIBRARIES).filter((name) => all.some((s) => LIBRARIES[name](s.body)));
  return { first: all.filter((s) => named.has(s.url)).reduce((n, s) => n + s.bytes, 0), named: named.size, loaded };
}

test.describe('heavy libraries load on use', () => {
  test('every page stays under the first-load budget and downloads exactly the libraries its visuals draw with', async ({ page }) => {
    test.setTimeout(PAGES.length * 8_000);
    const without = [];
    const withViz = [];
    for (const pg of PAGES) {
      const { first, named, loaded } = await recorded(page, pg.file);
      expect(named, `${pg.file}: scripts named by the HTML`).toBeGreaterThan(0);
      expect(first, `${pg.file}: first-load JavaScript`).toBeLessThanOrEqual(FIRST_LOAD_JS);
      // the libraries the page's mounted visuals were drawn with: a chart is ECharts; a graph is
      // the library its handle names (the graph component's renderer)
      const used = await page.evaluate((names) => {
        const graphs = Object.values(window.__graphs || {}).map((g) => g.library);
        return names.filter((n) => (n === 'echarts' ? Object.keys(window.__charts || {}).length > 0 : graphs.includes(n)));
      }, Object.keys(LIBRARIES));
      expect(loaded, `${pg.file}: libraries downloaded`).toEqual(used);
      (used.length ? withViz : without).push(pg.file);
    }
    // the site has both kinds of page, or this test proves nothing
    expect(without.length).toBeGreaterThan(0);
    expect(withViz.length).toBeGreaterThan(0);
  });

  test('an entity page downloads the graph library only when its graph comes near the viewport', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const loaded = [];
    page.on('response', (r) => {
      if (r.request().resourceType() === 'script') loaded.push(r.body().then((b) => LIBRARIES.cytoscape(b.toString('utf8')), () => false));
    });
    const asked = async () => (await Promise.all(loaded)).some(Boolean);
    await open(page, 'host-core.html');
    await page.waitForLoadState('networkidle');
    const far = await page.locator('#ego').evaluate((e) => e.getBoundingClientRect().top - window.innerHeight);
    expect(far, 'the graph opens further down than it loads').toBeGreaterThan(400);
    expect(await asked()).toBe(false);
    await drawn(page, 'ego');
    expect(await asked()).toBe(true);
  });

  test('a page is ready only once the graph in view is drawn', async ({ page }) => {
    await page.addInitScript(() => {
      // what the graphs had drawn at the moment the page said it was ready
      new MutationObserver(() => {
        if (document.body?.dataset.ready !== 'true' || window.__atReady) return;
        window.__atReady = [...document.querySelectorAll('[data-graph]')].map((g) => [g.id, g.dataset.synced === 'true']);
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-ready'] });
    });
    await open(page, 'network.html');
    expect(await page.evaluate(() => window.__atReady)).toContainEqual(['topology', true]);
  });

  test('a chart whose library arrives after the theme changed draws once, in the new theme', async ({ page }) => {
    test.skip(LIVE, 'holds a chunk of the local export');
    test.skip(!data.measured, 'nothing measured in this export');
    let release;
    let requested;
    const held = new Promise((ok) => { release = ok; });
    const asked = new Promise((ok) => { requested = ok; });
    await page.route('**/_next/static/chunks/*.js', async (route) => {
      const res = await route.fetch();
      const body = await res.text();
      if (LIBRARIES.echarts(body)) {
        requested();
        await held;
      }
      await route.fulfill({ response: res, body });
    });
    await page.goto('measured.html');
    // a chart asks for ECharts from its effect, so the page is hydrated; it is not ready yet,
    // because Ready waits for the chart
    await asked;
    expect(await page.evaluate(() => document.body.dataset.ready)).toBeUndefined();
    await page.locator('#theme-toggle').click();
    await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
    release();
    await page.waitForFunction(() => document.body.dataset.ready === 'true');
    const rtt = await page.evaluate(() => ({ live: !window.__charts.rtt.isDisposed(), boxes: document.querySelectorAll('#rtt canvas').length }));
    expect(rtt).toEqual({ live: true, boxes: 1 });
  });
});
