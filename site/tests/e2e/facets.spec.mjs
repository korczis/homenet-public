// Facets in a real browser (src/lib/routes.mjs FACETS, COMPOSE.facet): a value that groups
// entities (a recipe group, a severity) is a link wherever it shows, and its page lists its
// members, draws how they relate and links back; the glossary is linked in a catalogue's prose.
import { test, expect, open, save, data, eco, docs } from './fixtures.mjs';
import { entities } from '../../src/lib/routes.mjs';

const index = entities(data, eco, docs);
const chartOf = (page, id) => page.evaluate((x) => Boolean(window.__charts?.[x]), id);

test.describe('facets', () => {
  test('a recipe group on recipes.html opens its page: members, their graph, and back to a recipe', async ({ page }) => {
    await open(page, 'recipes.html');
    const group = page.locator('#catalogue-recipe a[data-entity^="facet:recipe-group/"]').first();
    const id = (await group.getAttribute('data-entity')).slice('facet:'.length);
    const facet = index.get(`facet:${id}`);
    await save(page);
    await group.click();
    await expect(page).toHaveURL(new RegExp(`${facet.file}$`));
    await expect(page.locator('h1')).toContainText(facet.title);
    await expect(page.locator('#members tbody tr')).toHaveCount(facet.facet.members.length);
    await expect.poll(() => chartOf(page, 'ego').then((ego) => ego || chartOf(page, 'relations'))).toBe(true);
    await expect(page.locator('a[data-entity^="facet:recipe-group/"]').first()).toBeVisible();
    const member = page.locator('#members a[data-entity^="recipe:"]').first();
    const href = await member.getAttribute('href');
    await save(page);
    await member.click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
  });

  test('a glossary term in a catalogue description opens its page', async ({ page }) => {
    await open(page, 'recipes.html');
    const term = page.locator('#catalogue-recipe a.term-link').first();
    const href = await term.getAttribute('href');
    expect(href).toMatch(/^term-[a-z0-9-]+\.html$/);
    await expect(term).toHaveAttribute('title', /\S/);
    await save(page);
    await term.click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
  });

  test('a severity badge is the link to its page, and the page fits a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, 'alerts.html');
    const badge = page.locator('#catalogue-alert a[data-entity^="facet:severity/"]').first();
    await expect(badge.locator('[data-severity]')).toHaveCount(1);
    const href = await badge.getAttribute('href');
    await save(page);
    await badge.click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
    await expect(page.locator('#members tbody tr').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
});
