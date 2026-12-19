// The landing page (index.html) in a real browser: the hero is the page's only h1, with an honest
// build label and the install line with its copy button; the three demos open their simulators
// on the scenario they describe; the numbers and the latest measurement come from the data; the
// "what you can do here" cards and the catalogue map come from the route table; the network
// preview draws every machine as a card (Cytoscape.js through the viz layer's graph component),
// fits its box on a desktop and a phone, keeps its layout in the address, maximizes, and opens
// the Network page focused on a clicked node; the theme survives a reload; a 390 px phone gets one column.
import { test, expect, ready, save, open, drawn, marked, reload, query, maximizeAndEscape, toggleTheme, data } from './fixtures.mjs';
import { pageHref } from '../../src/lib/links.mjs';
import { KINDS, RELATION_KINDS, entities, hubs } from '../../src/lib/routes.mjs';
import { summary } from '../../src/lib/model.mjs';
import { INSTALL, PAGES } from '../../src/lib/site.mjs';

const s = summary(data);

test.describe('overview', () => {
  test('the hero, the numbers and the latest measurement come from the data', async ({ page }) => {
    await open(page, '');
    await expect(page.locator('[data-hero-lead]')).toContainText(`${s.hosts} machines`);
    await expect(page.locator('[data-hero-lead]')).toContainText(`${s.links} links`);
    const stats = await page.locator('[data-stat]').allTextContents();
    expect(stats).toEqual([s.hosts, s.resolvers, s.probes, s.adrs].map(String));
    const notes = await page.locator('[data-stat-note]').allTextContents();
    expect(notes).toHaveLength(4);
    expect(notes[0]).toContain(`${s.tailnet} of them reachable from anywhere`);
    expect(notes[3]).toContain(`${s.resolutions} findings acted on`);
    await expect(page.locator('main')).not.toContainText('1 gateway');
    const m = data.measured;
    await expect(page.locator('[data-measured-at]')).toHaveText(m.measured_at);
    await expect(page.locator('[data-vantage] a')).toHaveAttribute('href', `host-${m.vantage}.html`);
    await expect(page.locator('[data-up]')).toHaveText(`${m.hosts.filter((h) => h.up).length} of ${m.hosts.length}`);
    await expect(page.locator('[data-ports]')).toHaveText(String(m.hosts.reduce((n, h) => n + h.services.length, 0)));
    for (const tool of Object.keys(m.tools)) await expect(page.locator('[data-source]')).toContainText(tool);
  });

  test('what you can do here and the catalogue map come from the route table', async ({ page }) => {
    await open(page, '');
    const tasks = PAGES.filter((p) => p.id !== 'overview');
    await expect(page.locator('[data-task]')).toHaveCount(tasks.length);
    for (const p of tasks) await expect(page.locator(`[data-task="${p.id}"]`)).toHaveAttribute('href', pageHref(p.id));
    await expect(page.locator('#catalogue-grid [data-catalogue-link]')).toHaveCount(KINDS.length);
    for (const cta of ['install', 'network', 'query', 'agents']) await expect(page.locator(`[data-cta="${cta}"]`)).toHaveAttribute('href', pageHref(cta));
    await save(page);
    await page.locator('[data-cta="query"]').click();
    await page.waitForURL(/query\.html/);
    await ready(page);
  });

  test('the hero is the only h1, with an honest build label and the install line to copy', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await open(page, '');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveText('A home network, kept as code.');
    const label = page.locator('[data-build-label]');
    const commit = (await (await page.request.get('revision.txt')).text()).trim();
    await expect(label).toContainText(`Build ${commit.slice(0, 7)} · measured ${data.measured.measured_at} (snapshot)`);
    await expect(label).toHaveAttribute('href', pageHref('measured'));
    await expect(page.locator('main')).not.toContainText('Live');
    await expect(page.locator('#install-cmd')).toHaveText(INSTALL);
    await page.locator('#install-copy').click();
    await expect(page.locator('#install-copy')).toHaveText('Copied');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(INSTALL);
    await page.locator('[data-cta="demos"]').click();
    await expect(page.locator('#demos')).toBeInViewport();
  });

  test('each demo opens its simulator on the scenario it describes', async ({ page }) => {
    await open(page, '');
    await expect(page.locator('[data-demo]')).toHaveCount(3);
    // the network what-if: the machines the card says lose the internet are the stopped scenario's
    const net = page.locator('[data-demo-open="network"]');
    const lost = Number((await page.locator('[data-demo="network"] [data-demo-result]', { hasText: 'lose the internet' }).textContent()).match(/\d+/)[0]);
    await save(page);
    await net.click();
    await page.waitForURL(/network\.html\?(stop|cut)=/);
    await ready(page);
    await drawn(page, 'topology');
    expect(lost).toBeGreaterThan(0);
    await expect(page.locator('#whatif-table [data-status*="no-internet"]')).toHaveCount(lost);
    // the DNS simulator: the resolver the card takes down is down in the simulator
    await open(page, '');
    const dnsHref = await page.locator('[data-demo-open="dns"]').getAttribute('href');
    const down = new URL(dnsHref, page.url()).searchParams.get('down');
    await save(page);
    await page.locator('[data-demo-open="dns"]').click();
    await page.waitForURL(/dns\.html\?client=/);
    await ready(page);
    expect(query(page).get('down')).toBe(down);
    await expect(page.locator('#dns-answer')).toContainText(data.dns.resolvers.find((x) => x !== down));
    // the observability break-a-part: the part the card breaks is broken
    await open(page, '');
    const part = new URL(await page.locator('[data-demo-open="observability"]').getAttribute('href'), page.url()).searchParams.get('break');
    await save(page);
    await page.locator('[data-demo-open="observability"]').click();
    await page.waitForURL(/observability\.html\?break=/);
    await ready(page);
    await expect(page.locator('#break')).toHaveValue(part);
    await expect(page.locator('[data-impact]')).not.toHaveAttribute('data-impact', 'none');
  });

  test('on a 390 px phone the landing page is one column with nothing wider than the screen', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, '');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    const [a, b] = await page.locator('[data-demo]').evaluateAll((els) => els.slice(0, 2).map((e) => e.getBoundingClientRect().top));
    expect(b).toBeGreaterThan(a);
    await expect(page.locator('h1')).toBeInViewport();
    await expect(page.locator('[data-cta="install"]')).toBeInViewport();
  });

  // The preview is drawn by the viz layer's graph component (components/viz/Graph.client.tsx);
  // window.__graphs.preview is its renderer-neutral handle.
  const graph = (page) => page.evaluate(() => {
    const g = window.__graphs?.preview;
    return g && { library: g.library, layout: g.layout, variant: g.variant, nodes: g.nodes(), edges: g.edges().length };
  });
  // The nodes whose card lies outside the graph's box, by id.
  const outside = (page) => page.evaluate(() => {
    const g = window.__graphs.preview;
    const box = document.getElementById('preview').getBoundingClientRect();
    return g.nodes().filter((id) => {
      const r = g.box(id);
      return r.x < box.x - 1 || r.y < box.y - 1 || r.x + r.width > box.x + box.width + 1 || r.y + r.height > box.y + box.height + 1;
    });
  });

  test('the network preview draws every machine as a card, keeps its layout in the address, maximizes and opens a node', async ({ page }) => {
    await open(page, '');
    await drawn(page, 'preview');
    await expect.poll(async () => (await graph(page))?.nodes.length).toBe(s.nodes);
    // a 1280 px box shows the wide tree when it is shallow enough to read there; one level more (a
    // switch behind a switch) takes the middle arrangement. At 1440 px the wide one is held by
    // graph-gestures.spec.mjs and graph-labels.spec.mjs.
    expect(await graph(page)).toMatchObject({ library: 'cytoscape', layout: 'tree', edges: data.links.length });
    expect((await graph(page)).variant).toMatch(/^(wide|mid)$/);
    await expect(page.locator('#preview [data-graph-node]')).toHaveCount(s.nodes);
    const name = data.hosts[0].name;
    const card = page.locator(`#preview [data-graph-node="${name}"]`);
    await expect(card).toHaveAttribute('href', pageHref('network', { node: name }));
    await expect(card).toContainText(name);
    await expect(page.locator('#preview [data-graph-legend] li')).toHaveCount(new Set(data.links.map((l) => l.kind)).size + 1);
    await expect.poll(() => outside(page)).toEqual([]);
    // pointing at a node lights its links
    await card.hover();
    await expect.poll(() => marked(page, 'preview', 'lit', 'edges')).not.toEqual([]);
    await card.focus();
    await page.locator('#preview-layout').focus();
    // the theme redraws the edges and the legend in its palette
    const legend = () => page.locator('#preview [data-graph-legend] line').first().getAttribute('stroke');
    const light = await legend();
    await toggleTheme(page);
    await expect.poll(legend).not.toBe(light);
    await toggleTheme(page);
    await page.locator('#preview-layout').selectOption('rings');
    expect(query(page).get('preview')).toBe('rings');
    await reload(page);
    await expect(page.locator('#preview-layout')).toHaveValue('rings');
    await expect.poll(async () => (await graph(page))?.layout).toBe('rings');
    await maximizeAndEscape(page, 'preview');
    await expect.poll(() => outside(page)).toEqual([]);
    await page.locator('#preview-layout').selectOption('tree');
    expect(query(page).has('preview')).toBe(false);
    await page.goto(page.url().replace(/(\?.*)?$/, '?preview=nonsense'));
    await ready(page);
    await expect(page.locator('#preview-layout')).toHaveValue('tree');
    await drawn(page, 'preview');
    await save(page);
    await page.locator(`#preview [data-graph-node="${name}"]`).click();
    await page.waitForURL(new RegExp(`network\\.html\\?node=${name}$`));
    await ready(page);
  });

  test('on a 390 px phone the preview shows every node unclipped, as compact nodes, without zoom buttons', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, '');
    await drawn(page, 'preview');
    await expect.poll(async () => (await graph(page))?.variant).toBe('narrow');
    await page.locator('#preview').scrollIntoViewIfNeeded();
    await expect.poll(() => outside(page)).toEqual([]);
    await expect(page.locator('#preview [data-graph-tools]')).toHaveCount(0);
    // a name stays readable: its line is drawn at least 12 px tall (16 px unscaled)
    const smallest = await page.locator('#preview [data-graph-label]').evaluateAll((els) => Math.min(...els.map((e) => e.getBoundingClientRect().height)));
    expect(smallest).toBeGreaterThan(12);
    await save(page);
  });

  test('the theme toggle switches to dark and the choice survives a reload', async ({ page }) => {
    await open(page, '');
    await page.locator('#theme-toggle').click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await reload(page);
    await expect(page.locator('html')).toHaveClass(/dark/);
    await expect(page.locator('#theme-toggle-light-icon')).toBeVisible();
    await page.locator('#theme-toggle').click();
    await expect(page.locator('html')).not.toHaveClass(/dark/);
  });

  test('the vocabulary promotes the most connected terms, rules and recipes, and each opens', async ({ page }) => {
    await open(page, '');
    const index = entities(data);
    for (const kind of RELATION_KINDS) {
      const card = page.locator(`[data-vocabulary="${kind}"]`);
      const top = hubs(data, index, kind);
      await expect(card.locator('[data-vocabulary-hub]')).toHaveCount(top.length);
      expect(await card.locator('[data-vocabulary-hub]').first().getAttribute('href')).toBe(top[0].href);
    }
    const hub = page.locator('[data-vocabulary="term"] [data-vocabulary-hub]').first();
    const box = await hub.boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(44);
    await hub.click();
    await page.waitForURL(/term-/);
    await ready(page);
  });
});
