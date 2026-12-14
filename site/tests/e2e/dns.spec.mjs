// DNS (dns.html) in a real browser: the split-horizon simulator answers by view, fails over,
// names the subnet router, animates the query leg by leg and draws it at once under reduced
// motion; its scenario lives in the address.
import { test, expect, open, reload, query, maximizeAndEscape, toggleTheme, data } from './fixtures.mjs';
import { dnsAnswer } from '../../src/lib/model.mjs';

test.describe('dns', () => {
  const [primary, secondary] = data.dns.resolvers;
  const lanClient = data.hosts.find((h) => h.attachment === 'lan').name;
  const away = data.hosts.find((h) => h.attachment === 'tailnet').name;

  test('the simulator answers by view and fails over', async ({ page }) => {
    await open(page, 'dns.html');
    await expect(page.locator('[data-answer]')).toHaveAttribute('data-answer', 'tailnet');
    await page.locator('#dns-client').selectOption(lanClient);
    await expect(page.locator('[data-answer]')).toHaveAttribute('data-answer', 'lan');
    await page.locator(`input[name="down"][value="${primary}"]`).check();
    await expect(page.locator('#dns-sim')).toHaveAttribute('data-resolver', secondary);
    await expect(page.locator('#dns-legs [data-leg="fail"]')).toContainText(`asks ${primary}: no reply`);
    await page.locator(`input[name="down"][value="${secondary}"]`).check();
    await expect(page.locator('[data-answer]')).toHaveAttribute('data-answer', 'none');
    await expect(page.locator('#dns-legs [data-leg="none"]')).toBeVisible();
    await expect.poll(() => (query(page).get('down') || '').split(',').sort()).toEqual([primary, secondary].sort());
    await reload(page);
    await expect(page.locator('[data-answer]')).toHaveAttribute('data-answer', 'none');
    await expect(page.locator('#dns-client')).toHaveValue(lanClient);
    await page.locator(`input[name="down"][value="${secondary}"]`).uncheck();
    await expect(page.locator('#dns-sim')).toHaveAttribute('data-resolver', secondary);
    await maximizeAndEscape(page, 'dns-sim');
    await toggleTheme(page);
    await toggleTheme(page);
  });

  test('a subnet router is named for a LAN-only target, and bad parameters fall back', async ({ page }) => {
    const lanOnly = data.hosts.find((h) => !h.tailnet).name;
    await open(page, `dns.html?client=nobody&target=${lanOnly}&down=${primary},bogus`);
    await expect(page.locator('#dns-answer')).toContainText(`subnet router ${secondary}`);
    await expect(page.locator('#dns-legs [data-leg="connect"]')).toHaveCount(2);
    await page.locator('#dns-target').selectOption(away);
    await expect(page.locator('#dns-legs [data-leg="connect"]')).toHaveCount(1);
    await open(page, 'dns.html?target=nobody');
    await expect(page.locator('#dns-target')).toHaveValue(primary);
  });

  test('the query runs its path leg by leg', async ({ page }) => {
    const r = dnsAnswer(data, { client: away, target: primary, down: [primary] });
    await open(page, `dns.html?down=${primary}`);
    await expect(page.locator('#dns-sim')).toHaveAttribute('data-motion', 'animated');
    const legs = Number(await page.locator('#dns-sim').getAttribute('data-legs'));
    expect(legs).toBe(4);
    expect(r.resolver).toBe(secondary);
    // Every leg becomes the current one in turn, and the dot labels the question and the answer.
    for (const step of ['0', '1', '2']) {
      await page.waitForFunction((st) => document.getElementById('dns-sim').dataset.step === st, step, { timeout: 8000 });
    }
    await expect(page.locator('#dns-legs [aria-current="step"]')).toHaveCount(1);
  });

  test('reduced motion draws the answer without animating', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, 'dns.html');
    await expect(page.locator('#dns-sim')).toHaveAttribute('data-motion', 'static');
    const legs = await page.locator('#dns-sim').getAttribute('data-legs');
    await expect(page.locator('#dns-sim')).toHaveAttribute('data-step', legs);
    await expect(page.locator('#dns-sim line[class*="stroke-primary"]')).toHaveCount(1);
    await expect(page.locator('#dns-legs [aria-current]')).toHaveCount(0);
  });
});

test.describe('dns on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('the simulator fits the width and answers', async ({ page }) => {
    const lanClient = data.hosts.find((h) => h.attachment === 'lan').name;
    await open(page, 'dns.html');
    const [scroll, inner] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    expect(scroll).toBeLessThanOrEqual(inner);
    expect((await page.locator('#dns-sim').boundingBox()).width).toBeGreaterThan(300);
    await page.locator('#dns-client').selectOption(lanClient);
    await expect(page.locator('[data-answer]')).toHaveAttribute('data-answer', 'lan');
  });
});
