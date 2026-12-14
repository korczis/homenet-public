// Every route of the site in a real browser: each entity page and catalogue loads without an
// error and mounts every component; the charts navigate when clicked; tables filter and sort;
// the global search works from the keyboard and the mouse; a newer build is announced.
import { readFileSync } from 'node:fs';
import { test, expect, ready, save } from './fixtures.mjs';
import { KINDS, entities } from '../../src/lib/routes.mjs';

const data = JSON.parse(readFileSync(new URL('../../../public/homenet.json', import.meta.url), 'utf8'));
const eco = JSON.parse(readFileSync(new URL('../../../public/ecosystem.json', import.meta.url), 'utf8'));
const index = entities(data, eco);

async function open(page, path) {
  await save(page);
  await page.goto(path);
  await ready(page);
}

// The page coordinates of a data point of a chart, from ECharts' own coordinate conversion.
async function point(page, id, finder, value) {
  await page.locator(`#${id}`).scrollIntoViewIfNeeded();
  const [x, y] = await page.evaluate(([i, f, v]) => window.__charts[i].convertToPixel(f, v), [id, finder, value]);
  const box = await page.locator(`#${id}`).boundingBox();
  return { x: box.x + x, y: box.y + y };
}

test.describe('every route', () => {
  for (const k of KINDS) {
    test(`the ${k.plural.toLowerCase()} catalogue and every page of it`, async ({ page }) => {
      test.setTimeout(240_000);
      await open(page, k.index);
      await expect(page.locator(`[data-nav-kind="${k.kind}"]`)).toHaveAttribute('aria-current', 'page');
      const list = [...index.values()].filter((e) => e.kind === k.kind);
      await expect(page.locator(`#catalogue-${k.kind} tbody tr`)).toHaveCount(list.length);
      for (const e of list) {
        await open(page, e.file);
        await expect(page.locator('h1')).toContainText(e.title);
        await expect(page.locator('nav[aria-label="Breadcrumb"]')).toContainText(k.plural);
        const charts = await page.locator('[data-component]').evaluateAll((els) => els.map((el) => el.id));
        for (const id of charts) expect(await page.evaluate((i) => Boolean(window.__charts[i]), id), `${e.file} ${id}`).toBe(true);
      }
    });
  }
});

test.describe('components', () => {
  test('the ego graph opens a neighbour, maximizes, and redraws with the theme', async ({ page }) => {
    await open(page, 'host-core.html');
    const box = await page.locator('#ego').boundingBox();
    // hover the centre node and the first edge's midpoint, so both tooltips are drawn
    const centre = await point(page, 'ego', { seriesIndex: 0 }, [0, 0]);
    await page.mouse.move(centre.x, centre.y);
    const props = JSON.parse(await page.locator('#ego').getAttribute('data-props'));
    const n = props.nodes.filter((x) => !x.center)[0];
    const a = -Math.PI / 2;
    const target = await point(page, 'ego', { seriesIndex: 0 }, [Math.cos(a) * 100, Math.sin(a) * 100]);
    await page.mouse.move((centre.x + target.x) / 2, (centre.y + target.y) / 2);
    // an edge has no page: the click handler runs and the page stays
    await page.mouse.click((centre.x + target.x) / 2, (centre.y + target.y) / 2);
    expect(page.url()).toMatch(/host-core\.html/);
    await page.locator('[data-maximize="ego"]').click();
    await expect(page.locator('#frame-ego')).toHaveClass(/viz-max/);
    await page.keyboard.press('Escape');
    await page.locator('#theme-toggle').click();
    await expect.poll(() => page.evaluate(() => Boolean(window.__charts.ego))).toBe(true);
    expect(box.width).toBeGreaterThan(200);
    await save(page);
    await page.mouse.click(target.x, target.y);
    await page.waitForURL(new RegExp(n.href.replace('.', '\\.')));
    await ready(page);
  });

  test('the hop chart and the RTT bars open the machine they show', async ({ page }) => {
    test.skip(!data.measured, 'nothing measured in this export');
    await open(page, 'measured.html');
    const props = JSON.parse(await page.locator('#rtt').getAttribute('data-props'));
    const i = props.items.findIndex((it) => it.values[0] !== null);
    const bar = await point(page, 'rtt', { xAxisIndex: 0, yAxisIndex: 0 }, [props.items[i].values[0] / 2, i]);
    await page.mouse.move(bar.x, bar.y - 4);
    const hops = JSON.parse(await page.locator('#internet-hops').getAttribute('data-props'));
    const j = hops.series[0].hops.findIndex((h) => h.href && h.rtt_ms !== null);
    const dot = await point(page, 'internet-hops', { seriesIndex: 0 }, [j, hops.series[0].hops[j].rtt_ms]);
    await page.mouse.move(dot.x, dot.y);
    await save(page);
    await page.mouse.click(dot.x, dot.y);
    await page.waitForURL(new RegExp(hops.series[0].hops[j].href.replace('.', '\\.')));
    await ready(page);
    await open(page, 'measured.html');
    const again = await point(page, 'rtt', { xAxisIndex: 0, yAxisIndex: 0 }, [props.items[i].values[0] / 2, i]);
    await save(page);
    await page.mouse.click(again.x, again.y - 4);
    await page.waitForURL(new RegExp(props.items[i].href.replace('.', '\\.')));
    await ready(page);
  });

  test('a catalogue filters and sorts', async ({ page }) => {
    await open(page, 'machines.html');
    const rows = page.locator('#catalogue-host tbody tr');
    const q = page.locator('[data-table-search="catalogue-host"]');
    await q.fill('core');
    await expect(rows.filter({ visible: true })).toHaveCount(1);
    await expect(page.locator('[data-table-count="catalogue-host"]')).toHaveText(`1 of ${data.hosts.length}`);
    await q.fill('');
    await expect(rows.filter({ visible: true })).toHaveCount(data.hosts.length);
    const first = () => rows.first().locator('td').first().textContent();
    await page.locator('#catalogue-host [data-sort="0"]').click();
    const asc = await first();
    await page.locator('#catalogue-host [data-sort="0"]').click();
    expect(await first()).not.toBe(asc);
    await page.locator('#catalogue-host [data-sort="5"]').click();
    await expect(page.locator('#catalogue-host [data-sort="5"]')).toHaveAttribute('data-dir', 'asc');
  });
});

test.describe('search and freshness', () => {
  test('the global search opens a machine from the keyboard', async ({ page }) => {
    await open(page, 'index.html');
    await page.keyboard.press('/');
    await expect(page.locator('#site-search')).toBeFocused();
    await page.keyboard.type('zzzz-nothing');
    await expect(page.locator('[data-no-hit]')).toBeVisible();
    await page.locator('#site-search').fill('');
    await page.locator('#site-search').dispatchEvent('input');
    await expect(page.locator('#search-results')).toBeHidden();
    await page.locator('#site-search').fill('core');
    await page.locator('#site-search').dispatchEvent('input');
    await expect(page.locator('#search-results [role="option"]').first()).toContainText('core');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowUp');
    await expect(page.locator('#search-results [aria-selected="true"]')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(page.locator('#search-results')).toBeHidden();
    await page.keyboard.press('Control+k');
    await expect(page.locator('#site-search')).toBeFocused();
    await page.keyboard.type('machines');
    await page.locator('footer').click({ position: { x: 5, y: 5 } });
    await expect(page.locator('#search-results')).toBeHidden();
    await page.locator('#site-search').fill('core');
    await page.locator('#site-search').dispatchEvent('input');
    await save(page);
    await page.keyboard.press('Enter');
    await page.waitForURL(/core/);
    await ready(page);
  });

  test('a newer build is announced', async ({ page }) => {
    await open(page, 'host-core.html');
    await page.route('**/revision.txt', (r) => r.fulfill({ body: 'f'.repeat(40) }));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(page.locator('#fresh-banner')).toContainText('fffffff');
  });
});
