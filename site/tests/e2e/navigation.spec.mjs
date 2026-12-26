// Moving around the site in a real browser: cross-document View Transitions (on by default, off
// under reduced motion, where a link still simply loads its page); the search on a 390 px phone
// (the navbar's search button, or "/" on a keyboard, opens the same search); and an unknown
// address at any depth (/homenet-public/a/b/c), which GitHub Pages answers with 404.html: its
// <base> makes the shell, the search, the links and the service worker resolve under the base;
// the SQLite engine served as application/wasm and the worker served from the base. All of it
// runs against production too (BASE_URL), where only it means something.
import { test, expect, ready, save, open, data, LIVE, servedCommit } from './fixtures.mjs';
import { BASE_PATH } from '../../src/lib/deploy.mjs';
import { VENDOR } from '../../scripts/browser.mjs';
import { pageHref } from '../../src/lib/links.mjs';

// The @view-transition rules of the page's style sheets, with the media condition around each.
const transitions = (page) => page.evaluate(() => {
  const found = [];
  const walk = (rules, media) => {
    for (const r of rules) {
      if (r.cssRules && r.media) walk(r.cssRules, r.media.mediaText);
      else if (/^@view-transition/.test(r.cssText)) found.push({ media, text: r.cssText.replace(/\s+/g, ' ') });
    }
  };
  for (const sheet of document.styleSheets) walk(sheet.cssRules, '');
  return found;
});

test.describe('view transitions', () => {
  test('a link to another page cross-fades the main column, unless the reader asks for less motion', async ({ page }) => {
    await open(page, '');
    const rules = await transitions(page);
    expect(rules).toEqual([{ media: '(prefers-reduced-motion: no-preference)', text: '@view-transition { navigation: auto; }' }]);
    const name = () => page.evaluate(() => getComputedStyle(document.querySelector('main')).viewTransitionName);
    expect(await name()).toBe('main-column');
    // a maximized frame must sit above its backdrop, so the main column is not named meanwhile
    await page.locator('[data-maximize="preview"]').click();
    expect(await name()).toBe('none');
    await page.locator('[data-maximize="preview"]').click();
    expect(await name()).toBe('main-column');
    await save(page);
    await page.locator(`#sidebar a[href="${pageHref('dns')}"]`).first().click();
    await page.waitForURL(/dns\.html$/);
    await ready(page);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, '');
    expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: no-preference)').matches)).toBe(false);
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('main')).viewTransitionName)).toBe('none');
    await save(page);
    await page.locator('[data-task="network"]').click();
    await page.waitForURL(/network\.html$/);
    await ready(page);
    await expect(page.locator('h1')).toHaveText('Síť / Network');
  });
});

test.describe('search on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the search button and "/" open the same search, Escape and the button close it', async ({ page }) => {
    await open(page, '');
    const input = page.locator('#site-search');
    const button = page.locator('#search-toggle');
    await expect(input).toBeHidden();
    await expect(button).toBeVisible();
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await button.click();
    await expect(input).toBeVisible();
    await expect(input).toBeFocused();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    const box = await input.boundingBox();
    expect(box.width).toBeGreaterThan(300);
    const host = data.hosts[0].name;
    await input.fill(host);
    await expect(page.locator('#search-results li').first()).toBeVisible();
    await button.click();
    await expect(input).toBeHidden();
    // "/" on a phone's keyboard opens it too, and Escape closes it
    await page.locator('h1').click();
    await page.keyboard.press('/');
    await expect(input).toBeVisible();
    await expect(input).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(input).toBeHidden();
    // typing "/" into a field does not open it
    await page.locator('#preview-layout').focus();
    await page.keyboard.press('/');
    await expect(input).toBeHidden();
    // a hit opens its page
    await button.click();
    await input.fill(host);
    await page.keyboard.press('ArrowDown');
    await save(page);
    await page.keyboard.press('Enter');
    await page.waitForURL(new RegExp(`-${host}\\.html$`));
    await ready(page);
  });

  test('on a desktop the search box is always there and the button is not', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await open(page, '');
    await expect(page.locator('#site-search')).toBeVisible();
    await expect(page.locator('#search-toggle')).toBeHidden();
    await page.locator('h1').click();
    await page.keyboard.press('/');
    await expect(page.locator('#site-search')).toBeFocused();
  });
});

test.describe('an unknown address at any depth', () => {
  // Only production says how GitHub Pages answers an unknown address (status, 404.html, its
  // <base>) and what scope the worker gets there, so this runs there too (BASE_URL).
  test.use({ serviceWorkers: 'allow' });

  test('gets 404.html whose shell, search, links and service worker resolve under the base', async ({ page, baseURL }) => {
    // the worker precaches the whole build first: over the network of production that takes a while
    test.setTimeout(LIVE ? 180_000 : 90_000);
    test.info().annotations.push({ type: 'expect-errors', description: 'the browser logs the 404 status of the page itself' });
    const res = await page.goto('a/b/c');
    expect(res.status()).toBe(404);
    await ready(page);
    await expect(page.locator('h1')).toHaveText('Nenalezeno / Not found');
    expect(await page.evaluate(() => document.baseURI)).toBe(baseURL);
    expect(new URL(baseURL).pathname).toBe(`${BASE_PATH}/`);
    // the shell is styled (its CSS and chunks loaded) and its links point under the base
    expect(await page.locator('#navbar').evaluate((e) => getComputedStyle(e).position)).toBe('fixed');
    expect(await page.locator(`#sidebar a[href="${pageHref('dns')}"]`).first().evaluate((a) => a.href)).toBe(`${baseURL}${pageHref('dns')}`);
    // the service worker registers with the site's scope, not /a/b/
    await page.waitForFunction(() => document.body.dataset.offline === 'ready', null, { timeout: LIVE ? 170_000 : 80_000 });
    const worker = await page.evaluate(async () => {
      const r = await navigator.serviceWorker.getRegistration();
      return { scope: r.scope, script: r.active.scriptURL };
    });
    expect(worker).toEqual({ scope: baseURL, script: `${baseURL}sw.js` });
    // the search loads its index and opens a hit
    const host = data.hosts[0].name;
    await page.locator('#site-search').fill(host);
    const hit = page.locator('#search-results a').first();
    await expect(hit).toBeVisible();
    expect(await hit.evaluate((a) => a.href)).toMatch(new RegExp(`^${baseURL}[a-z]+-${host}\\.html$`));
    await save(page);
    await hit.click();
    await page.waitForURL(new RegExp(`${BASE_PATH}/[a-z]+-${host}\\.html$`));
    await ready(page);
    // a real page has no <base>, so its #fragment links stay on the page
    expect(await page.locator('base').count()).toBe(0);
  });
});

test.describe('the files the browser runs', () => {
  test('the SQLite engine is served as WebAssembly and the service worker from the base', async ({ request, baseURL }) => {
    // a browser compiles a module streamed with any other type only after a slower fallback, and
    // a worker served from elsewhere could not control the site's pages
    const wasm = await request.get(`${VENDOR}/sql-wasm-browser.wasm`);
    expect(wasm.status()).toBe(200);
    expect(wasm.headers()['content-type']).toBe('application/wasm');
    expect([...new Uint8Array((await wasm.body()).subarray(0, 4))]).toEqual([0, 0x61, 0x73, 0x6d]);
    const sw = await request.get('sw.js');
    expect(sw.status()).toBe(200);
    expect(sw.url()).toBe(`${baseURL}sw.js`);
    expect(sw.headers()['content-type']).toMatch(/javascript/);
    expect(await sw.text()).toContain(`const CACHE = "homenet-${await servedCommit(request)}"`);
  });
});
