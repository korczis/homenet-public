// Tooling (tooling.html) in a real browser: the route finder runs Dijkstra on the chosen
// endpoints and link kinds, draws the route and its single points of failure on the graph, and
// picks endpoints from clicks on the graph.
import { test, expect, open, reload, query, clickNode, marked, maximizeAndEscape, toggleTheme, data } from './fixtures.mjs';
import { linkKinds, shortestPath, chokepoints } from '../../src/lib/model.mjs';

const settle = (page) => page.waitForFunction(() => document.getElementById('route')?.dataset.synced === 'true');

test.describe('tooling', () => {
  const away = data.hosts.filter((h) => h.attachment === 'tailnet').pop().name;
  const nas = data.hosts.find((h) => h.role === 'nas').name;

  test('the route finder runs Dijkstra on the chosen endpoints and kinds', async ({ page }) => {
    await open(page, 'tooling.html');
    await settle(page);
    const best = shortestPath(data, away, nas);
    await expect(page.locator('[data-route]')).toHaveAttribute('data-route', best.path.join('>'));
    await expect(page.locator('[data-route]')).toHaveAttribute('data-cost', String(best.cost));
    await expect(page.locator('[data-choke]')).toHaveAttribute('data-choke', chokepoints(data, away, nas).join(','));
    await expect.poll(async () => (await marked(page, 'route', 'hit')).length).toBe(best.path.length + best.hops.length);
    expect(await marked(page, 'route', 'choke', 'nodes')).toEqual(chokepoints(data, away, nas).sort());
    // the reader may lay the graph out as rings; the route stays lit
    await page.locator('#route-layout').selectOption('rings');
    expect(query(page).get('route')).toBe('rings');
    await expect(page.locator('#route')).toHaveAttribute('data-layout', 'rings');
    expect((await marked(page, 'route', 'hit')).length).toBe(best.path.length + best.hops.length);
    await page.locator('#route-layout').selectOption('tree');
    await page.locator('input[name="route-kind"][value="tailnet"]').uncheck();
    await expect(page.locator('[data-route]')).toHaveAttribute('data-route', 'none');
    // the links of a kind switched off fade
    expect(await marked(page, 'route', 'faded', 'edges')).toEqual(data.links.filter((l) => l.kind === 'tailnet').map((l) => `${l.from}--${l.to}`).sort());
    for (const k of linkKinds(data)) await page.locator(`input[name="route-kind"][value="${k.kind}"]`).uncheck();
    await expect(page.locator('#route-result')).toContainText('no link kinds');
    await page.locator('input[name="route-kind"][value="tailnet"]').check();
    await page.locator('#route-from').selectOption('core');
    await page.locator('#route-to').selectOption('pi');
    expect(query(page).get('from')).toBe('core');
    await reload(page);
    await settle(page);
    await expect(page.locator('[data-route]')).toHaveAttribute('data-route', shortestPath(data, 'core', 'pi', ['tailnet']).path.join('>'));
    await maximizeAndEscape(page, 'route');
    await toggleTheme(page);
    await toggleTheme(page);
  });

  test('unknown endpoints in the address fall back to the defaults', async ({ page }) => {
    await open(page, 'tooling.html?from=x&to=y');
    await expect(page.locator('#route-from')).toHaveValue(away);
    await expect(page.locator('#route-to')).toHaveValue(nas);
  });

  test('clicks on the graph pick the start and the end; the swap reverses them', async ({ page }) => {
    await open(page, 'tooling.html');
    await settle(page);
    await expect(page.locator('[data-pick]')).toHaveAttribute('data-pick', 'from');
    await clickNode(page, 'route', 'core');
    await expect(page.locator('#route-from')).toHaveValue('core');
    await expect(page.locator('[data-pick]')).toHaveAttribute('data-pick', 'to');
    await clickNode(page, 'route', 'desktop');
    await expect(page.locator('#route-to')).toHaveValue('desktop');
    await expect(page.locator('[data-route]')).toHaveAttribute('data-route', shortestPath(data, 'core', 'desktop').path.join('>'));
    await page.locator('#route-swap').click();
    await expect(page.locator('#route-from')).toHaveValue('desktop');
    await expect(page.locator('[data-route]')).toHaveAttribute('data-route', shortestPath(data, 'desktop', 'core').path.join('>'));
    expect(query(page).get('to')).toBe('core');
  });
});

test.describe('tooling on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('the route finder fits the width', async ({ page }) => {
    await open(page, 'tooling.html');
    await settle(page);
    const [scroll, inner] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    expect(scroll).toBeLessThanOrEqual(inner);
    expect((await page.locator('#route').boundingBox()).width).toBeGreaterThan(300);
    await page.locator('#route-to').selectOption('core');
    await expect(page.locator('[data-route]')).toHaveAttribute('data-route', shortestPath(data, data.hosts.filter((h) => h.attachment === 'tailnet').pop().name, 'core').path.join('>'));
  });
});
