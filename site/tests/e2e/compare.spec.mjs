// How it compares (compare.html) in a real browser: the market filtered by category from the
// select, the address and a bar, and the page on a phone.
import { test, expect, save, ready, open, reload, query, point, maximizeAndEscape, toggleTheme, data } from './fixtures.mjs';
import { positioning } from '../../src/lib/model.mjs';

const c = positioning(data);

test.describe('how it compares', () => {
  test('a category filters the market from the select, the URL and a bar; the statement is on the landing page', async ({ page }) => {
    // the chart redraws on every choice; without motion its bars are where the click lands
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const rows = page.locator('#market-table tbody tr');
    const visible = page.locator('#market-table tbody tr:not([hidden])');
    await open(page, '');
    await expect(page.locator('#positioning-statement')).toContainText('not a product');
    await save(page);
    await page.locator('#positioning-statement a[href="compare.html"]').click();
    await ready(page);
    await expect(rows).toHaveCount(c.market.length);
    await expect(page.locator('#resolutions-table tbody tr')).toHaveCount(c.resolutions.length);
    await expect(page.locator('#advantages li')).toHaveCount(c.advantages.length);
    await expect(page.locator('#not-claims li')).toHaveCount(c.notClaims.length);
    const [top] = c.categories;
    await page.locator('#category').selectOption(top.key);
    await expect(visible).toHaveCount(top.value);
    expect(query(page).get('category')).toBe(top.key);
    await reload(page);
    await expect(page.locator('#category')).toHaveValue(top.key);
    await expect(visible).toHaveCount(top.value);
    const last = c.categories[c.categories.length - 1];
    const i = await page.evaluate((name) => window.__charts['chart-market'].getOption().yAxis[0].data.indexOf(name), last.key);
    const at = await point(page, 'chart-market', { seriesIndex: 0 }, [last.value - 0.5, i]);
    await page.mouse.click(at.x, at.y);
    await expect(page.locator('#category')).toHaveValue(last.key);
    await expect(visible).toHaveCount(last.value);
    await page.mouse.click(at.x, at.y);
    await expect(page.locator('#category')).toHaveValue('');
    await expect(visible).toHaveCount(c.market.length);
    await toggleTheme(page);
    await maximizeAndEscape(page, 'chart-market');
    await open(page, 'compare.html?category=bogus');
    await expect(page.locator('#category')).toHaveValue('');
  });

  test('fits a phone: one column, nothing wider than the screen', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, 'compare.html');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    const chart = await page.locator('#chart-market').boundingBox();
    expect(chart.width).toBeGreaterThan(200);
    expect(chart.x + chart.width).toBeLessThanOrEqual(390);
    for (const id of ['positioning-statement', 'advantages', 'not-claims', 'market-table']) {
      const box = await page.locator(`#${id}`).evaluate((e) => e.closest('.rounded-lg').getBoundingClientRect().toJSON());
      expect(box.right, id).toBeLessThanOrEqual(390);
    }
  });
});
