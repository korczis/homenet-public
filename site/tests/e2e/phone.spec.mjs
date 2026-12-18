// A phone (390 px) in a real browser: every control of the shell is a 44 px tap target (the
// navbar buttons, the crumbs, the footer's standalone links) and the dominant text of the page is
// 16 px, on the landing and on the first machine's page (derived from the data).
import { test, expect, open, data } from './fixtures.mjs';
import { pageHref } from '../../src/lib/links.mjs';
import { file } from '../../src/lib/routes.mjs';

const PAGES = ['', file('host', data.hosts[0].name)];

// The font size that carries the most visible characters in the main column.
const dominant = (page) => page.evaluate(() => {
  const sizes = {};
  const walker = document.createTreeWalker(document.querySelector('main') || document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walker.nextNode());) {
    const el = n.parentElement;
    const t = n.textContent.trim();
    if (!t || !el || !el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') continue;
    const px = parseFloat(getComputedStyle(el).fontSize);
    sizes[px] = (sizes[px] || 0) + t.length;
  }
  return Number(Object.entries(sizes).sort((a, b) => b[1] - a[1])[0][0]);
});

test.describe('a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const path of PAGES) {
    test(`tap targets and text size on ${path || 'the landing'}`, async ({ page }) => {
      await open(page, path);
      for (const id of ['toggleSidebarMobile', 'search-toggle', 'theme-toggle']) {
        const box = await page.locator(`#${id}`).boundingBox();
        expect(box.width, id).toBeGreaterThanOrEqual(44);
        expect(box.height, id).toBeGreaterThanOrEqual(44);
      }
      const brand = await page.locator(`#navbar a[href$="${pageHref('overview').split('/').pop()}"]`).first().boundingBox();
      expect(brand.height).toBeGreaterThanOrEqual(44);
      for (const link of await page.locator('footer [data-sitemap] a').all()) {
        expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(44);
      }
      expect((await page.locator('footer a[href^="https://github.com"]').last().boundingBox()).height).toBeGreaterThanOrEqual(44);
      expect(await dominant(page)).toBeGreaterThanOrEqual(16);
    });
  }

  test('a crumb of an entity page is a 44 px target, and the menu\'s entries too', async ({ page }) => {
    await open(page, PAGES[1]);
    const crumb = page.locator('nav[aria-label="Breadcrumb"] a').first();
    expect((await crumb.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await page.locator('#toggleSidebarMobile').click();
    const entry = page.locator('#sidebar a[aria-current="page"], #sidebar a').first();
    await expect(entry).toBeVisible();
    expect((await entry.boundingBox()).height).toBeGreaterThanOrEqual(44);
  });
});
