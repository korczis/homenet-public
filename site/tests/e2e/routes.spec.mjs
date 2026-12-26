// Every route of the site in a real browser, reached as a reader reaches it: a walk that follows
// the links from the served index loads every page of the sitemap without an error and mounts
// every component; the charts navigate when clicked; tables filter and sort;
// the global search works from the keyboard and the mouse; every entity page as served carries
// its canonical address, OpenGraph and JSON-LD.
import { test, expect, ready, save, open, drawn, clickNode, clickEdge, maximizeAndEscape, point, data, eco, docs, siteFile, LIVE } from './fixtures.mjs';
import { COMPOSE, KINDS, entities, withTerms } from '../../src/lib/routes.mjs';
import { PAGES_URL } from '../../src/lib/deploy.mjs';
import { headProblems } from '../../scripts/build.mjs';

// No trace, not even of a retry on production: the walk's grew to 1.9 GB over 740 pages (measured
// 2026-12-18), and the walk names every page that fails and why.
test.use({ trace: 'off' });

const index = entities(data, eco, docs);

// The walk, as a reader moves: from the served index, follow every link of every page reached
// (the sidebar, the catalogues, the entity pages, the story pages) with a visited set, staying
// under the base path. Never a typed list: on production a typed list misses what the pages
// actually link to. Every page reached must answer 200 without a console error and mount every
// chart; an entity page carries its title and its kind's breadcrumb; a catalogue lists every
// entity of its kind; every other file a page links to (the API, the data, the installer) must
// answer 200. Finally every route of the build's own sitemap must have been reached.
// WALKERS tabs walk at once; each records its coverage as the fixture's page does.
const WALKERS = 4;
// A tab keeps the memory and the coverage of every page it showed, so a walk in four tabs slowed
// from 220 pages a minute to 5 (measured 2026-12-18). Each tab is replaced after this many pages.
const TAB_PAGES = 20;
// The walk's time is derived from the pages it must load, never typed: a fixed bound fell behind
// the site (300 s held for ~380 pages, then the hosted runner timed out at 445). The budget per
// page is what one walker needs on a slow hosted runner (2 vCPU), with room; production is slower.
const PAGE_MS = { build: 6_000, live: 12_000 };
const walkTimeout = (pages, live) => Math.max(120_000, Math.ceil(pages / WALKERS) * (live ? PAGE_MS.live : PAGE_MS.build));

// An entity (not a term) whose lead mentions a glossary term: its page links the term in the lead.
const withTerm = [...index.values()].find((e) => !['term', 'doc'].includes(e.kind) && Array.isArray(withTerms(e.lead, data.glossary)));

test.describe('glossary terms on an entity page', () => {
  test('a term in the lead links to its page, with its definition on hover', async ({ page }) => {
    await open(page, withTerm.file);
    const term = page.locator('[data-lead] a.term-link').first();
    const href = await term.getAttribute('href');
    expect(href).toMatch(/^term-[a-z0-9-]+\.html$/);
    await expect(term).toHaveAttribute('title', /\S/);
    await expect(term).toHaveAttribute('data-entity', /^term:/);
    await expect(term).toHaveCSS('text-decoration-style', 'dotted');
    await expect(page.locator('h1 a.term-link')).toHaveCount(0);
    await save(page);
    await term.click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
    await expect(page.locator('h1')).toBeVisible();
  });
});

test.describe('the walk', () => {
  test('every page of the sitemap is reached by following links from the index, and each mounts', async ({ context, request, baseURL }) => {
    const routesOf = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].slice(PAGES_URL.length) || 'index.html');
    test.setTimeout(walkTimeout(routesOf(await (await request.get('sitemap.xml')).text()).length, LIVE));
    const byFile = new Map([...index.values()].map((e) => [e.file, e]));
    const catalogues = new Map(KINDS.map((k) => [k.index, k]));
    const plural = new Map(KINDS.map((k) => [k.kind, k.plural]));
    const queue = ['index.html'];
    const seen = new Set(queue);
    const problems = [];
    let busy = 0;

    async function visit(tab, file) {
      if (!file.endsWith('.html')) {
        const res = await request.get(file);
        if (!res.ok()) problems.push(`${file}: HTTP ${res.status()}`);
        return;
      }
      await save(tab);
      tab.walking = file;
      const res = await tab.goto(file);
      if (res.status() !== 200) {
        problems.push(`${file}: HTTP ${res.status()}`);
        return;
      }
      await ready(tab);
      const found = await tab.evaluate(() => ({
        h1: document.querySelector('h1')?.textContent ?? '',
        crumbs: document.querySelector('nav[aria-label="Breadcrumb"]')?.textContent ?? '',
        charts: [...document.querySelectorAll('[data-component]')].map((el) => [el.id, Boolean(window.__charts?.[el.id])]),
        // a graph further down than it loads is not drawn yet (components/viz/Graph.client.tsx)
        graphs: [...document.querySelectorAll('[data-graph]')].filter((el) => { const b = el.getBoundingClientRect(); return b.top < window.innerHeight + 400 && b.bottom > -400; }).map((el) => [el.id, el.dataset.synced === 'true']),
        current: [...document.querySelectorAll('[data-nav-kind][aria-current="page"]')].map((el) => el.dataset.navKind),
        rows: Object.fromEntries([...document.querySelectorAll('table[id^="catalogue-"]')].map((t) => [t.id, t.querySelectorAll('tbody tr').length])),
        hrefs: [...document.querySelectorAll('a[href]')].map((a) => new URL(a.getAttribute('href'), document.baseURI).href),
      }));
      for (const [id, mounted] of [...found.charts, ...found.graphs]) if (!mounted) problems.push(`${file}: chart ${id} did not mount`);
      const e = byFile.get(file);
      if (e && !found.h1.includes(e.title)) problems.push(`${file}: h1 "${found.h1}" lacks "${e.title}"`);
      if (e && !found.crumbs.includes(plural.get(e.kind))) problems.push(`${file}: breadcrumb lacks ${plural.get(e.kind)}`);
      const k = catalogues.get(file);
      if (k) {
        const count = [...index.values()].filter((x) => x.kind === k.kind).length;
        if (!found.current.includes(k.kind)) problems.push(`${file}: the sidebar does not mark ${k.kind} current`);
        if (found.rows[`catalogue-${k.kind}`] !== count) problems.push(`${file}: ${found.rows[`catalogue-${k.kind}`]} rows, ${count} entities`);
      }
      for (const href of found.hrefs) {
        const next = siteFile(href, baseURL);
        if (next && !seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
      }
    }

    // a tab of the walk fails it on a console error or an uncaught exception as the fixture's page
    // does, and saves its coverage the same way
    async function freshTab() {
      const tab = await context.newPage();
      tab.on('pageerror', (err) => problems.push(`${tab.walking}: ${err}`));
      tab.on('console', (m) => { if (m.type() === 'error') problems.push(`${tab.walking}: ${m.text()}`); });
      if (!LIVE) await tab.coverage.startJSCoverage({ resetOnNavigation: false });
      return tab;
    }
    async function leave(tab) {
      await save(tab, false);
      await tab.close();
    }

    async function walker() {
      let tab = await freshTab();
      for (let visits = 0; ; ) {
        const file = queue.shift();
        if (file === undefined) {
          if (!busy) return leave(tab);
          await new Promise((ok) => setTimeout(ok, 25));
          continue;
        }
        busy += 1;
        try {
          if (visits === TAB_PAGES) {
            await leave(tab);
            tab = await freshTab();
            visits = 0;
          }
          visits += 1;
          await visit(tab, file);
        } finally {
          busy -= 1;
        }
      }
    }

    await Promise.all(Array.from({ length: WALKERS }, walker));
    expect.soft(problems, 'what the pages reached showed').toEqual([]);
    const sitemap = await (await request.get('sitemap.xml')).text();
    const routes = routesOf(sitemap);
    expect(routes.length).toBeGreaterThan(KINDS.length);
    expect(routes.filter((f) => !seen.has(f)), 'routes of the sitemap that no link leads to').toEqual([]);
  });
});

test.describe('the exported head', () => {
  test('every entity page, as served, carries its canonical address, OpenGraph and JSON-LD', async ({ request }) => {
    // Fetch in bounded-parallel batches: against production (the Verify production job) there are
    // hundreds of pages, and one request at a time overran the 45 s test timeout and tore the
    // request context down mid-flight. A small pool keeps every page within the budget without
    // flooding the server.
    const files = [...index.values()].map((e) => e.file);
    const problems = [];
    const POOL = 20;
    for (let i = 0; i < files.length; i += POOL) {
      const batch = await Promise.all(files.slice(i, i + POOL).map(async (file) => {
        const res = await request.get(file);
        return { file, ok: res.ok(), text: res.ok() ? await res.text() : '' };
      }));
      for (const r of batch) {
        expect(r.ok, r.file).toBe(true);
        problems.push(...headProblems(r.text, r.file));
      }
    }
    expect(problems).toEqual([]);
  });
});

test.describe('components', () => {
  test('the ego graph opens a neighbour, maximizes, and redraws with the theme', async ({ page }) => {
    await open(page, 'host-core.html');
    await drawn(page, 'ego');
    const index = entities(data, eco, docs);
    const g = COMPOSE.host(index.get('host:core'), data, index, eco).find((x) => x?.component === 'ego');
    const n = g.nodes.find((x) => !x.center);
    await page.locator(`#ego [data-graph-node="${n.id}"]`).hover();
    await expect.poll(() => page.evaluate(() => window.__graphs.ego.marked('lit', 'edges').length)).toBe(g.edges.filter((e) => [e.source, e.target].includes(n.id)).length);
    // a link of the graph has no page: a click on it stays here
    await clickEdge(page, 'ego', 'r0');
    expect(page.url()).toMatch(/host-core\.html/);
    await maximizeAndEscape(page, 'ego');
    const line = () => page.locator('#ego [data-graph-legend] line').first().getAttribute('stroke');
    const before = await line();
    await page.locator('#theme-toggle').click();
    await expect.poll(line).not.toBe(before);
    await save(page);
    await clickNode(page, 'ego', n.id);
    await page.waitForURL(new RegExp(n.href.replace('.', '\\.')));
    await ready(page);
  });

  test('the hop chart and the RTT bars open the machine they show', async ({ page }) => {
    test.skip(!data.measured, 'nothing measured in this export');
    await open(page, 'measured.html');
    const props = JSON.parse(await page.locator('#rtt').getAttribute('data-props'));
    const i = props.items.findIndex((it) => it.values[0] !== null);
    const bar = await point(page, 'rtt', { xAxisIndex: 0, yAxisIndex: 0 }, [props.items[i].values[0] / 2, i]);
    await page.mouse.move(bar.x, bar.y - 4);
    const hops = JSON.parse(await page.locator('#internet-hops').getAttribute('data-props'));
    const j = hops.series[0].hops.findIndex((h) => h.href && h.rtt_ms !== null);
    const dot = await point(page, 'internet-hops', { seriesIndex: 0 }, [j, hops.series[0].hops[j].rtt_ms]);
    await page.mouse.move(dot.x, dot.y);
    await save(page);
    await page.mouse.click(dot.x, dot.y);
    await page.waitForURL(new RegExp(hops.series[0].hops[j].href.replace('.', '\\.')));
    await ready(page);
    await open(page, 'measured.html');
    const again = await point(page, 'rtt', { xAxisIndex: 0, yAxisIndex: 0 }, [props.items[i].values[0] / 2, i]);
    await save(page);
    await page.mouse.click(again.x, again.y - 4);
    await page.waitForURL(new RegExp(props.items[i].href.replace('.', '\\.')));
    await ready(page);
  });

  test('a catalogue filters and sorts', async ({ page }) => {
    await open(page, 'machines.html');
    const rows = page.locator('#catalogue-host tbody tr');
    const q = page.locator('[data-table-search="catalogue-host"]');
    // a name no other machine's name contains, so it filters to one row (core stopped being one
    // when core-switch joined the data)
    const solo = data.hosts.map((x) => x.name).find((n) => data.hosts.filter((o) => o.name.includes(n)).length === 1);
    await q.fill(solo);
    await expect(rows.filter({ visible: true })).toHaveCount(1);
    await expect(rows.filter({ visible: true }).locator('td').first()).toHaveText(solo);
    await expect(page.locator('[data-table-count="catalogue-host"]')).toHaveText(`1 of ${data.hosts.length}`);
    await q.fill('');
    await expect(rows.filter({ visible: true })).toHaveCount(data.hosts.length);
    const first = () => rows.first().locator('td').first().textContent();
    await page.locator('#catalogue-host [data-sort="0"]').click();
    const asc = await first();
    await page.locator('#catalogue-host [data-sort="0"]').click();
    expect(await first()).not.toBe(asc);
    await page.locator('#catalogue-host [data-sort="5"]').click();
    await expect(page.locator('#catalogue-host [data-sort="5"]')).toHaveAttribute('data-dir', 'asc');
  });
});

test.describe('search', () => {
  test('the global search opens a machine from the keyboard', async ({ page }) => {
    await open(page, 'index.html');
    await page.keyboard.press('/');
    await expect(page.locator('#site-search')).toBeFocused();
    await page.keyboard.type('zzzz-nothing');
    await expect(page.locator('[data-no-hit]')).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    expect(page.url()).toMatch(/index\.html$/);
    await page.locator('#site-search').fill('');
    await page.locator('#site-search').dispatchEvent('input');
    await expect(page.locator('#search-results')).toBeHidden();
    await page.locator('#site-search').fill('core');
    await page.locator('#site-search').dispatchEvent('input');
    await expect(page.locator('#search-results [role="option"]').first()).toContainText('core');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowUp');
    await expect(page.locator('#search-results [aria-selected="true"]')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(page.locator('#search-results')).toBeHidden();
    await page.keyboard.press('Control+k');
    await expect(page.locator('#site-search')).toBeFocused();
    await page.keyboard.type('machines');
    // a click elsewhere (the footer's far corner, clear of the open list) closes the results
    const footer = await page.locator('footer').boundingBox();
    await page.locator('footer').click({ position: { x: footer.width - 5, y: footer.height - 5 } });
    await expect(page.locator('#search-results')).toBeHidden();
    await page.locator('#site-search').fill('core');
    await page.locator('#site-search').dispatchEvent('input');
    await save(page);
    await page.keyboard.press('Enter');
    await page.waitForURL(/core/);
    await ready(page);
  });
});
