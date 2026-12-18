// The Flowbite Pro shell around every page, in a real browser: every story page loads, marks
// itself current and carries its title; the sidebar drawer and its desktop collapse, the viz
// layer's refusals, the maximize deep link and the topology graph work with real clicks, keys
// and wheels (the overview and the theme are in overview.spec.mjs). The same file runs against
// production with BASE_URL (and EXPECT_COMMIT to pin the served commit).
import { test, expect, ready, save, open, drawn, query, data, servedCommit } from './fixtures.mjs';
import { PAGES } from '../../src/lib/site.mjs';

test.describe('shell', () => {
  test('every page loads, links to every other, and marks itself current', async ({ page }) => {
    // One test walks every story page, so its time grows with them (a CI runner took 49 s for 15).
    test.setTimeout(PAGES.length * 5_000);
    for (const pg of PAGES) {
      await open(page, pg.file);
      await expect(page).toHaveTitle(`${pg.title} · homenet`);
      await expect(page.locator(`[data-nav="${pg.id}"]`)).toHaveAttribute('aria-current', 'page');
      await expect(page.locator('[data-nav]')).toHaveCount(PAGES.length);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', new RegExp(`${pg.file === 'index.html' ? '' : pg.file}$`));
      // the page's own JSON-LD, and the BreadcrumbList of the breadcrumb it shows (not on the overview, whose hero is its header)
      await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(pg.header === false ? 1 : 2);
      await expect(page.locator('script[data-breadcrumbs]')).toHaveCount(pg.header === false ? 0 : 1);
      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /\/og\.png$/);
    }
    await open(page, 'index.html');
    await save(page);
    await page.locator('[data-nav="network"]').click();
    await ready(page);
    expect(page.url()).toMatch(/network\.html$/);
  });

  test('the mobile menu opens the sidebar drawer and the backdrop closes it', async ({ page }) => {
    await page.setViewportSize({ width: 400, height: 800 });
    await open(page, '');
    await expect(page.locator('#sidebar')).not.toBeInViewport();
    await page.locator('#toggleSidebarMobile').click();
    await expect(page.locator('#sidebar')).toBeInViewport();
    await expect(page.locator('#toggleSidebarMobile')).toHaveAttribute('aria-expanded', 'true');
    await page.locator('#sidebar-backdrop').click({ position: { x: 380, y: 400 } });
    await expect(page.locator('#sidebar-backdrop')).toHaveCount(0);
    await expect(page.locator('#sidebar')).not.toBeInViewport();
  });

  test('the desktop sidebar collapses to icons and the machines open on a machine page', async ({ page }) => {
    await open(page, 'host-core.html');
    await expect(page.locator('[data-nav-host="core"]')).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('[data-nav-kind="host"]')).not.toHaveAttribute('aria-current');
    const wide = (await page.locator('#sidebar').boundingBox()).width;
    await page.locator('#toggleSidebar').click();
    await expect(page.locator('#toggleSidebar')).toHaveAttribute('aria-expanded', 'false');
    await expect.poll(async () => (await page.locator('#sidebar').boundingBox()).width).toBeLessThan(wide / 2);
    await expect(page.locator('#main-content')).toHaveClass(/lg:ms-16/);
    await page.locator('#toggleSidebar').click();
    await expect(page.locator('#main-content')).toHaveClass(/lg:ms-64/);
  });

  test('the page names the commit that revision.txt serves', async ({ page, request }) => {
    // served.setup.mjs pins revision.txt to EXPECT_COMMIT; the page must name the same build
    const commit = await servedCommit(request);
    await open(page, '');
    await expect(page.locator('[data-commit]')).toHaveText(process.env.EXPECT_COMMIT || commit);
  });

  test('a newer build is announced, the same build is not', async ({ page }) => {
    await open(page, 'host-core.html');
    const served = page.waitForResponse('**/revision.txt');
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await served;
    await expect(page.locator('#fresh-banner')).toHaveCount(0);
    await page.route('**/revision.txt', (r) => r.fulfill({ body: 'f'.repeat(40) }));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(page.locator('#fresh-banner')).toContainText('fffffff');
  });
});

test.describe('viz layer', () => {
  test('refuses a missing or hidden box, and ignores a class change that is not the theme', async ({ page }) => {
    test.skip(!data.measured, 'nothing measured in this export');
    await open(page, 'measured.html');
    const msgs = await page.evaluate(() => {
      const hidden = document.createElement('div');
      hidden.id = 'hidden-box';
      document.body.append(hidden);
      hidden.style.display = 'none';
      return Promise.all([null, hidden].map((box) => window.__viz.ecInit(box).then(() => 'created', (e) => e.message)));
    });
    expect(msgs).toEqual(['chart box  is hidden or missing', 'chart box hidden-box is hidden or missing']);
    const before = await page.evaluate(() => window.__charts.rtt.id);
    await page.evaluate(() => document.documentElement.classList.add('not-the-theme'));
    await page.evaluate(() => new Promise((ok) => requestAnimationFrame(ok)));
    expect(await page.evaluate(() => window.__charts.rtt.id)).toBe(before);
  });

  test('reduced motion turns chart animation off', async ({ page }) => {
    test.skip(!data.measured, 'nothing measured in this export');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, 'measured.html');
    expect(await page.evaluate(() => window.__charts.rtt.getOption().animation)).toBe(false);
  });

  test('?max= opens a frame maximized; other keys do not restore it, Escape does', async ({ page }) => {
    await open(page, 'host-core.html?max=ego');
    await expect(page.locator('#frame-ego')).toHaveClass(/viz-max/);
    await expect(page.locator('[data-maximize="ego"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('nav').first()).toHaveAttribute('inert', '');
    await page.keyboard.press('a');
    await expect(page.locator('#frame-ego')).toHaveClass(/viz-max/);
    await page.keyboard.press('Escape');
    await expect(page.locator('#frame-ego')).not.toHaveClass(/viz-max/);
    expect(query(page).has('max')).toBe(false);
    await page.locator('[data-maximize="ego"]').click();
    await expect(page.locator('#frame-ego')).toHaveClass(/viz-max/);
    expect(query(page).get('max')).toBe('ego');
    await page.locator('[data-maximize="ego"]').click();
    await expect(page.locator('#frame-ego')).not.toHaveClass(/viz-max/);
  });
});

test.describe('topology graph', () => {
  test('draws every node, zooms only with Ctrl, restyles with the theme, and chooses a node', async ({ page }) => {
    await open(page, 'network.html');
    await drawn(page, 'topology');
    const n = await page.evaluate(() => window.__graphs.topology.nodes().length);
    expect(n).toBe(data.hosts.length + 2);
    const box = await page.locator('#topology').boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    const zoom = () => page.evaluate(() => window.__graphs.topology.zoom());
    const z0 = await zoom();
    await page.mouse.wheel(0, -200);
    expect(await zoom()).toBe(z0);
    await page.keyboard.down('Control');
    await page.mouse.wheel(0, -200);
    await page.mouse.wheel(0, 200);
    await page.mouse.wheel(0, -200);
    await page.keyboard.up('Control');
    await expect.poll(zoom).toBeGreaterThan(z0);
    const ink = () => page.locator('#topology [data-graph-label]').first().evaluate((e) => getComputedStyle(e).color);
    const light = await ink();
    await page.locator('#theme-toggle').click();
    await expect.poll(ink).not.toBe(light);
    await page.locator('#theme-toggle').click();
    // On the Network lab a click chooses the machine (its panel and the address); the panel's
    // own link opens its page (network.spec.mjs covers the navigation).
    // The zoom may have moved the machine out of the box: Fit brings every node back.
    await page.locator('#topology').getByLabel('Fit the graph').click();
    await page.locator('#topology [data-graph-node="core"]').click();
    await expect(page).toHaveURL(/[?&]node=core(&|$)/);
  });
});
