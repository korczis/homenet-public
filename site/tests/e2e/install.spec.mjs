// Install / join (install.html) in a real browser: the one-liner and its copy button (with the
// fallback when the clipboard refuses), the steps walked beside the installer lines that do them,
// and the page on a phone.
import { existsSync, readFileSync } from 'node:fs';
import { test, expect, open, reload, query, toggleTheme, data } from './fixtures.mjs';
import { installSteps } from '../../src/lib/model.mjs';
import { INSTALL } from '../../src/lib/site.mjs';

const installer = new URL('../../../public/install.sh', import.meta.url);
const script = existsSync(installer) ? readFileSync(installer, 'utf8') : null;
const steps = installSteps(script, data);

test.describe('install', () => {
  test('shows the one-liner, the steps and the script, and copies the command', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await open(page, 'install.html');
    await expect(page.locator('#install-cmd')).toHaveText(INSTALL);
    await expect(page.locator('[data-step]')).toHaveCount(steps.length);
    await expect(page.locator('pre[data-mermaid]')).toHaveCount(0);
    await expect(page.locator('#hub-gets li')).toHaveCount(5);
    if (script) await expect(page.locator('#install-source')).toBeVisible();
    else await expect(page.getByText('not published yet')).toBeVisible();
    const res = await page.request.get('install.sh');
    expect(res.status()).toBe(script ? 200 : 404);
    if (script) expect(await page.locator('#install-source [data-line]').count()).toBe(script.replace(/\n$/, '').split('\n').length);
    await page.locator('#install-copy').click();
    await expect(page.locator('#install-copy')).toHaveText('Copied');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(INSTALL);
    await toggleTheme(page);
    await toggleTheme(page);
  });

  test('selects the command when the clipboard refuses', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('denied')) } });
    });
    await open(page, 'install.html');
    await page.locator('#install-copy').click();
    await expect(page.locator('#install-copy')).toHaveText(/Selected/);
    expect(await page.evaluate(() => getSelection().toString())).toBe(INSTALL);
  });

  test('walks the steps beside the installer lines that do them', async ({ page }) => {
    test.skip(!script, 'the installer is not published');
    await open(page, 'install.html');
    const lit = page.locator('#install-source [data-lit="true"]');
    await expect(lit).toHaveCount(0);
    await expect(page.locator('#step-prev')).toBeDisabled();
    await page.locator('#step-next').click();
    expect(query(page).get('step')).toBe('1');
    await expect(page.locator('[data-step="1"]')).toHaveAttribute('aria-current', 'step');
    await expect(lit.first()).toContainText(steps[0].title.split(' ')[0]);
    const first = await lit.count();
    expect(first).toBeGreaterThan(0);
    await page.locator('#step-next').click();
    expect(query(page).get('step')).toBe('2');
    await expect(lit.first()).toContainText(steps[1].title.split(' ')[0]);
    await page.locator('#step-prev').click();
    expect(query(page).get('step')).toBe('1');
    await page.locator(`[data-step="${steps.length}"] button`).click();
    await expect(page.locator('#step-next')).toBeDisabled();
    await reload(page);
    await expect(page.locator(`[data-step="${steps.length}"]`)).toHaveAttribute('aria-current', 'step');
    await page.locator(`[data-step="${steps.length}"] button`).click();
    expect(query(page).has('step')).toBe(false);
    await expect(lit).toHaveCount(0);
    await open(page, 'install.html?step=99');
    await expect(page.locator('[aria-current="step"]')).toHaveCount(0);
  });

  test('fits a phone: the line, the copy button and the steps stay on the screen', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, 'install.html');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    for (const sel of ['#install-cmd', '#install-copy', '[data-step="1"]', '#hub-gets']) {
      const box = await page.locator(sel).boundingBox();
      expect(box.x + box.width, sel).toBeLessThanOrEqual(390);
    }
  });
});
