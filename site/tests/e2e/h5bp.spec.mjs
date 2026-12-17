// The HTML5 Boilerplate files as a browser meets them: every page head links the manifest, the
// icons and the theme colours, and each linked file answers with what it claims to be.
import { test, expect, open, data } from './fixtures.mjs';

test.describe('html5 boilerplate', () => {
  test('the head links a manifest, icons and theme colours that all answer', async ({ page }) => {
    await open(page, 'index.html');
    await expect(page.locator('meta[name="theme-color"]')).toHaveCount(2);
    const hrefs = await page.locator('link[rel="manifest"], link[rel="icon"], link[rel="apple-touch-icon"]').evaluateAll((ls) => ls.map((l) => l.href));
    expect(hrefs).toHaveLength(4);
    for (const href of hrefs) {
      const res = await page.request.get(href);
      expect(res.status(), href).toBe(200);
    }
    const manifest = await (await page.request.get(hrefs.find((x) => x.endsWith('.webmanifest')))).json();
    expect(manifest.description).toContain(`${data.hosts.length} machines`);
    for (const icon of manifest.icons) expect((await page.request.get(new URL(icon.src, page.url()).href)).status(), icon.src).toBe(200);
  });

  test('humans.txt and security.txt are served as text', async ({ page }) => {
    await open(page, 'index.html');
    const humans = await page.request.get('humans.txt');
    expect(await humans.text()).toContain('/* TEAM */');
    const security = await page.request.get('.well-known/security.txt');
    expect(await security.text()).toMatch(/^Contact: /);
  });
});
