// The landing page (index.html) in a real browser: the hero is the page's only h1, with an honest
// build label and the install line with its copy button; the three demos open their simulators
// on the scenario they describe; the numbers and the latest measurement come from the data; the
// "what you can do here" cards and the catalogue map come from the route table; the network
// preview draws every node, keeps its layout in the address, maximizes, and opens the Network
// page focused on a tapped node; the theme survives a reload; a 390 px phone gets one column.
import { test, expect, ready, save, open, reload, query, maximizeAndEscape, data } from './fixtures.mjs';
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
    await page.waitForFunction(() => document.getElementById('topology')?.dataset.synced === 'true');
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

  test('the network preview changes layout from the address, maximizes and opens a node', async ({ page }) => {
    await open(page, '');
    await expect.poll(() => page.evaluate(() => window.__graphs?.preview?.nodes().length)).toBe(s.nodes);
    await page.locator('#preview-layout').selectOption('concentric');
    expect(query(page).get('preview')).toBe('concentric');
    await reload(page);
    await expect(page.locator('#preview-layout')).toHaveValue('concentric');
    await maximizeAndEscape(page, 'preview');
    await page.locator('#preview-layout').selectOption('breadthfirst');
    expect(query(page).has('preview')).toBe(false);
    const name = data.hosts[0].name;
    await page.locator('#preview').scrollIntoViewIfNeeded();
    await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
    const p = await page.evaluate((n) => window.__graphs.preview.getElementById(n).renderedPosition(), name);
    await save(page);
    await page.locator('#preview').click({ position: { x: p.x, y: p.y } });
    await page.waitForURL(new RegExp(`network\\.html\\?node=${name}$`));
    await ready(page);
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
