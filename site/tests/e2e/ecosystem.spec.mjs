// Ecosystem (ecosystem.html) in a real browser: the relation graph around homenet with its
// relation filter (kept in the address) and clicks, the languages chart, a card per repository,
// the relation table, and the anonymous count of private projects (rule project.ecosystem-derived).
import {
  test, expect, open, drawn, reload, save, query, clickNode, marked, maximizeAndEscape, toggleTheme, eco,
} from './fixtures.mjs';
import { ecosystemGraph } from '../../src/lib/model.mjs';

test.describe('ecosystem', () => {
  const g = ecosystemGraph(eco, eco.center);

  test('homenet sits in the middle of its related repositories; filters and clicks work', async ({ page }) => {
    await open(page, 'ecosystem.html');
    await drawn(page, 'eco-graph');
    const count = () => page.evaluate(() => window.__graphs['eco-graph'].nodes().length);
    await expect.poll(count).toBe(g.nodes.length);
    // homenet sits in the middle, the repositories it touches around it, the rest further out
    const centres = await page.evaluate(() => {
      const h = window.__graphs['eco-graph'];
      return Object.fromEntries(h.nodes().map((n) => { const b = h.box(n); return [n, [b.x + b.width / 2, b.y]]; }));
    });
    const [cx, cy] = centres[eco.center];
    const [xs, ys] = [0, 1].map((i) => Object.values(centres).map((c) => c[i]));
    const half = [xs, ys].map((v) => (Math.max(...v) - Math.min(...v)) / 2);
    expect(Math.abs(cx - Math.min(...xs) - half[0])).toBeLessThan(3);
    const out = (n) => Math.max(Math.abs(centres[n][0] - cx) / half[0], Math.abs(centres[n][1] - cy) / half[1]);
    const next = new Set(g.edges.filter((e) => e.from === eco.center || e.to === eco.center).flatMap((e) => [e.from, e.to]));
    next.delete(eco.center);
    const rest = g.nodes.map((n) => n.name).filter((n) => n !== eco.center && !next.has(n));
    expect(Math.max(...[...next].map(out))).toBeLessThan(Math.min(...rest.map(out)));
    const [top] = g.kinds;
    await page.locator(`#relation-filter input[value="${top.key}"]`).uncheck();
    await expect.poll(count).toBeLessThan(g.nodes.length);
    expect(query(page).get('rel')).not.toContain(top.key);
    await reload(page);
    await drawn(page, 'eco-graph');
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
    // Every card's name is the way to the repository's own page: a plain name was a baseline entry
    // that the daily refresh made stale, and the gate then stopped the deploy (2026-12-20).
    const heads = await page.locator('[id^="repo-"] > h3').evaluateAll((all) => all.map((h) => [h.textContent, h.querySelector('a')?.dataset.entity, h.querySelector('a')?.textContent]));
    expect(heads).toEqual(eco.repos.map((r) => [r.name, `repo:${r.name}`, r.name]));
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

test.describe('ecosystem on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('the graph shows the relations of one project at a time, and a tap shows another\'s', async ({ page }) => {
    const g = ecosystemGraph(eco, eco.center);
    const of = (name) => g.edges.filter((e) => e.from === name || e.to === name).map((e) => `${e.from}->${e.to}:${e.kind}`).sort();
    const edges = () => page.evaluate(() => window.__graphs['eco-graph'].edges().sort());
    await open(page, 'ecosystem.html');
    await drawn(page, 'eco-graph');
    await expect.poll(edges).toEqual(of(eco.center));
    // only what it relates to is drawn; every project can be chosen, and every kind stays in the legend
    const near = (name) => [...new Set([name, ...g.edges.filter((e) => e.from === name || e.to === name).flatMap((e) => [e.from, e.to])])].sort();
    const names = () => page.evaluate(() => window.__graphs['eco-graph'].nodes().sort());
    expect(await names()).toEqual(near(eco.center));
    await expect(page.locator('#eco-graph-of option')).toHaveCount(g.nodes.length);
    await expect(page.locator('#eco-graph [data-graph-legend] li')).toHaveCount(g.kinds.length);
    const other = g.nodes.filter((n) => !n.center).sort((a, b) => of(b.name).length - of(a.name).length)[0].name;
    expect(of(other)).not.toEqual(of(eco.center));
    await page.locator(`#eco-graph [data-graph-node="${other}"]`).tap();
    await expect.poll(edges).toEqual(of(other));
    expect(await names()).toEqual(near(other));
    expect(query(page).get('of')).toBe(other);
    expect(await marked(page, 'eco-graph', 'selected', 'nodes')).toEqual([other]);
    const line = page.locator('#eco-graph [data-graph-one]');
    await expect(line).toContainText(`Links of ${other}: ${of(other).length}.`);
    await reload(page);
    await drawn(page, 'eco-graph');
    await expect.poll(edges).toEqual(of(other));
    await line.getByRole('button').tap();
    await expect(page.locator(`#repo-${other.replace(/[^A-Za-z0-9-]/g, '-')}`)).toHaveClass(/ring-4/);
  });

  test('a desktop draws every relation at once', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await open(page, 'ecosystem.html?of=nonsense');
    await drawn(page, 'eco-graph');
    await expect.poll(() => page.evaluate(() => window.__graphs['eco-graph'].edges().length)).toBe(ecosystemGraph(eco, eco.center).edges.length);
    await expect(page.locator('#eco-graph [data-graph-one]')).toBeHidden();
  });
});
