// One entity page of every kind in a real browser, picked from the route layer, never typed: each
// shows every data-derived section its kind composes (at least the stub gate's MIN_DETAIL), mounts
// its charts and graphs, and the kind's label in its title leads to the kind's catalogue.
import { test, expect, open, drawn, data, eco, docs } from './fixtures.mjs';
import { COMPOSE, KIND, KINDS, entities } from '../../src/lib/routes.mjs';
import { MIN_DETAIL, detailSections } from '../../src/lib/ia.mjs';

const index = entities(data, eco, docs);
// The first entity of each kind, in catalogue order.
const FIRST = KINDS.map((k) => [...index.values()].find((e) => e.kind === k.kind)).filter(Boolean);
const CHARTS = ['bars', 'hops'];
const GRAPHS = ['ego', 'graph'];
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

test.describe('one detailed page per kind', () => {
  test('walks a page of every kind that has entities', () => {
    expect(FIRST.map((e) => e.kind)).toEqual(KINDS.map((k) => k.kind).filter((k) => [...index.values()].some((e) => e.kind === k)));
  });

  for (const e of FIRST) {
    test(`the first ${KIND[e.kind].label.toLowerCase()} page shows its derived sections and leads to its catalogue`, async ({ page }) => {
      await open(page, e.file);
      await expect(page.locator('h1')).toContainText(e.title);
      if (e.kind !== 'doc') {
        const specs = detailSections(COMPOSE[e.kind](e, data, index, eco));
        expect(specs.length, e.file).toBeGreaterThanOrEqual(MIN_DETAIL);
        for (const s of specs.filter((x) => x.title)) {
          await expect(page.getByRole('heading', { name: s.title, exact: true }).first()).toBeVisible();
        }
        if (specs.some((s) => s.component === 'stats' && s.items.some((i) => i.value !== 0))) await expect(page.locator('[data-stat]').first()).toBeVisible();
        for (const s of specs.filter((x) => CHARTS.includes(x.component))) {
          await expect.poll(() => page.evaluate((x) => Boolean(window.__charts?.[x]), s.id), `${e.file} ${s.id}`).toBe(true);
        }
        for (const s of specs.filter((x) => GRAPHS.includes(x.component))) await drawn(page, s.id ?? 'ego');
      }
      const label = page.locator('h1 a[data-kind-label]');
      await expect(label).toHaveText(KIND[e.kind].label);
      await expect(label).toHaveAttribute('href', KIND[e.kind].index);
      await label.click();
      await expect(page).toHaveURL(new RegExp(`${escape(KIND[e.kind].index)}$`));
      await expect(page.locator('h1')).toHaveText(KIND[e.kind].plural);
    });
  }
});
