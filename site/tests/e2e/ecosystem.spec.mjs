// Ecosystem (ecosystem.html) in a real browser: the relation graph around homenet with its
// relation filter (kept in the address) and clicks, the languages chart, a card per repository,
// the relation table, and the anonymous count of private projects (rule project.ecosystem-derived).
import {
  test, expect, open, reload, save, query, clickNode, maximizeAndEscape, toggleTheme, eco,
} from './fixtures.mjs';
import { ecosystemGraph } from '../../src/lib/model.mjs';

test.describe('ecosystem', () => {
  const g = ecosystemGraph(eco, eco.center);

  test('homenet sits in the middle of its related repositories; filters and clicks work', async ({ page }) => {
    await open(page, 'ecosystem.html');
    const count = () => page.evaluate(() => window.__graphs['eco-graph'].nodes().length);
    await expect.poll(count).toBe(g.nodes.length);
    const centre = await page.evaluate((c) => window.__graphs['eco-graph'].getElementById(c).position(), eco.center);
    expect(centre).toEqual({ x: 0, y: 0 });
    const [top] = g.kinds;
    await page.locator(`#relation-filter input[value="${top.key}"]`).uncheck();
    await expect.poll(count).toBeLessThan(g.nodes.length);
    expect(query(page).get('rel')).not.toContain(top.key);
    await reload(page);
    await expect(page.locator(`#relation-filter input[value="${top.key}"]`)).not.toBeChecked();
    await expect.poll(count).toBeLessThan(g.nodes.length);
    await page.locator(`#relation-filter input[value="${top.key}"]`).check();
    await expect.poll(count).toBe(g.nodes.length);
    expect(query(page).has('rel')).toBe(false);
    const target = g.nodes.find((n) => !n.center).name;
    await clickNode(page, 'eco-graph', target);
    const card = page.locator(`#repo-${target.replace(/[^A-Za-z0-9-]/g, '-')}`);
    await expect(card).toHaveClass(/ring-4/);
    await expect(card).not.toHaveClass(/ring-4/, { timeout: 4000 });
    await expect(page.locator('#chart-languages canvas')).toHaveCount(1);
    await expect(page.locator('[id^="repo-"]')).toHaveCount(eco.repos.length);
    await maximizeAndEscape(page, 'eco-graph');
    await maximizeAndEscape(page, 'chart-languages');
    await toggleTheme(page);
    await toggleTheme(page);
  });

  test('counts the private projects without naming them, and shows every relation with its evidence', async ({ page }) => {
    await open(page, 'ecosystem.html');
    await expect(page.getByText('private projects, never named')).toBeVisible();
    await expect(page.locator('[data-stat]').nth(1)).toHaveText(String(eco.scan.private));
    await expect(page.locator('#relation-kinds li')).toHaveCount(g.kinds.length);
    await expect(page.locator('#relation-table tbody tr').first()).toBeVisible();
    const card = page.locator(`#repo-${g.nodes.find((n) => !n.center).name.replace(/[^A-Za-z0-9-]/g, '-')}`);
    await save(page);
    await card.getByRole('link', { name: 'details' }).click();
    await expect(page.locator('h1')).toContainText(g.nodes.find((n) => !n.center).name);
    await expect(page).toHaveURL(/repo-/);
  });
});
