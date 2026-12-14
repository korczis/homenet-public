// Observability (observability.html) in a real browser: the "break a part" simulator (the
// layered pipeline, what goes silent, the timeline, play and scrub, the hold), every failure at a
// glance, the alert rules filtered by severity, and the charts of what is watched.
import { test, expect, save, open, reload, query, clickNode, point, maximizeAndEscape, toggleTheme, data } from './fixtures.mjs';
import { pipeline, pipelineImpact } from '../../src/lib/model.mjs';

const p = pipeline(data);
const [core] = data.dns.resolvers;

test.describe('observability', () => {
  test('every registered chart renders, regroups, and round-trips its parameter', async ({ page }) => {
    await open(page, 'observability.html');
    for (const id of ['chart-hosts', 'chart-os', 'chart-coverage', 'chart-probes']) {
      await page.locator(`#${id}`).scrollIntoViewIfNeeded();
      const w = await page.locator(`#${id} canvas`).evaluate((c) => c.width);
      expect(w, id).toBeGreaterThan(0);
    }
    // every value is in the static markup, for a reader without the canvas
    const html = await (await page.request.get('observability.html')).text();
    for (const role of new Set(data.hosts.map((h) => h.role))) expect(html).toMatch(new RegExp(`id="chart-coverage".*?<li><a href="role-${role}\\.html">${role}</a>`, 's'));
    await page.locator('#group-by').selectOption('os');
    expect(query(page).get('by')).toBe('os');
    await reload(page);
    await expect(page.locator('#group-by')).toHaveValue('os');
    await maximizeAndEscape(page, 'chart-os');
    await toggleTheme(page);
    await toggleTheme(page);
    // without motion the bars are drawn at once, where the click lands
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, 'observability.html?by=bogus');
    await expect(page.locator('#group-by')).toHaveValue('role');
    // a bar of a role opens the role's page
    const role = await page.evaluate(() => window.__charts['chart-coverage'].getOption().xAxis[0].data[0]);
    const at = await point(page, 'chart-coverage', { seriesIndex: 0 }, [0, 0.5]);
    await save(page);
    await page.mouse.click(at.x, at.y);
    await page.waitForURL(new RegExp(`role-${role}\\.html$`));
  });

  test('reduced motion turns chart animation off, and Play jumps to the end', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, 'observability.html?break=prometheus&at=0');
    await expect(page.locator('#chart-probes canvas')).toHaveCount(1);
    expect(await page.evaluate(() => window.__charts['chart-probes'].getOption().animation)).toBe(false);
    await expect(page.locator('#at')).toHaveValue('0');
    await page.locator('#play').click();
    const end = await page.locator('#at').getAttribute('max');
    await expect(page.locator('#at')).toHaveValue(end);
    expect(query(page).has('at')).toBe(false);
  });
});

test.describe('observability pipeline', () => {
  test('breaking a part greys out what goes silent and names who finds out', async ({ page }) => {
    await open(page, 'observability.html');
    await expect(page.locator('[data-impact]')).toHaveAttribute('data-impact', 'none');
    await expect(page.locator('#pipeline-timeline')).toHaveCount(0);
    await page.locator('#break').selectOption('prometheus');
    await expect(page.locator('[data-impact]')).toHaveAttribute('data-impact', 'the watchdog');
    expect(await page.evaluate(() => window.__graphs.pipeline.nodes('.silent').length)).toBeGreaterThan(1);
    await page.locator('#break').selectOption('ntfy');
    await expect(page.locator('[data-impact]')).toHaveAttribute('data-impact', 'nobody');
    await expect(page.locator('[data-event="lost"]')).toHaveCount(1);
    await page.locator('#break').selectOption('grafana');
    await expect(page.locator('[data-impact]')).toHaveAttribute('data-impact', 'the alert pipeline');
    await page.locator('#break').selectOption(core);
    await expect(page.locator('[data-impact]')).toHaveAttribute('data-impact', 'the watchdog');
    const labels = () => page.evaluate(() => {
      const cy = window.__graphs.pipeline;
      const on = (e) => e.style('label') !== '';
      return { watch: cy.edges('.kind-watch').filter(on).length, data: cy.edges('.kind-data').filter(on).length,
        dataAll: cy.edges('.kind-data').length, watchdogWatch: cy.getElementById('watchdog').connectedEdges('.kind-watch').length };
    });
    const quiet = await labels();
    expect(quiet.watch).toBe(0);
    expect(quiet.data).toBe(quiet.dataAll);
    await clickNode(page, 'pipeline', 'watchdog');
    expect((await labels()).watch).toBe(quiet.watchdogWatch);
    await clickNode(page, 'pipeline', 'phone');
    await expect(page.locator('[data-part-title]')).toHaveText('phone');
    expect(query(page).get('part')).toBe('phone');
    expect((await labels()).watch).toBe(0);
    await reload(page);
    await expect(page.locator('[data-part-title]')).toHaveText('phone');
    await expect(page.locator('#break')).toHaveValue(core);
    await page.locator('#part-close').click();
    await expect(page.locator('#pipeline-panel')).toBeHidden();
    expect(query(page).has('part')).toBe(false);
    await maximizeAndEscape(page, 'pipeline');
    await toggleTheme(page);
    expect(await page.evaluate(() => window.__graphs.pipeline.nodes()[0].style('text-wrap'))).toBe('wrap');
    await toggleTheme(page);
    await open(page, 'observability.html?break=bogus&part=bogus&hold=7&at=x');
    await expect(page.locator('#break')).toHaveValue('');
    await expect(page.locator('#hold')).toHaveValue('180');
    await expect(page.locator('#pipeline-panel')).toBeHidden();
  });

  test('the pipeline graph fills its box: no empty band above or below it', async ({ page }) => {
    await open(page, 'observability.html');
    await expect.poll(() => page.evaluate(() => window.__graphs?.pipeline?.nodes().length)).toBe(p.nodes.length);
    const gaps = () => page.evaluate(() => {
      const cy = window.__graphs.pipeline;
      const bb = cy.elements().renderedBoundingBox();
      return { top: bb.y1, bottom: cy.height() - bb.y2, left: bb.x1, right: cy.width() - bb.x2, height: cy.height() };
    });
    // the box takes the graph's proportions, so the fit is tight on both axes (padding 30)
    await expect.poll(async () => { const g = await gaps(); return Math.max(g.top, g.bottom) < g.height * 0.2; }).toBe(true);
    const g = await gaps();
    expect(Math.abs(g.top - g.bottom)).toBeLessThan(20);
    expect(Math.min(g.left, g.right)).toBeGreaterThan(10);
    // the Break and Hold selects are the one Flowbite select of the viz layer
    for (const id of ['break', 'hold']) {
      expect(await page.locator(`#${id}`).evaluate((e) => getComputedStyle(e).appearance)).toBe('none');
      expect(await page.locator(`#${id}`).evaluate((e) => getComputedStyle(e).backgroundImage)).toContain('svg');
    }
  });

  test('the timeline plays and scrubs: silence spreads, then the page travels to the phone', async ({ page }) => {
    await open(page, 'observability.html?break=prometheus');
    const events = page.locator('#pipeline-timeline li');
    await expect(events.first()).toHaveAttribute('data-event', 'break');
    await expect(events.last()).toHaveAttribute('data-event', 'page');
    await expect(page.locator('[data-past="false"]')).toHaveCount(0);
    const hits = () => page.evaluate(() => window.__graphs.pipeline.elements('.hit').length);
    expect(await hits()).toBeGreaterThan(0);
    // the clock at zero: only the broken part is marked
    await page.locator('#at').fill('0');
    expect(query(page).get('at')).toBe('0');
    await expect(page.locator('[data-clock]')).toHaveText('0:00');
    expect(await page.evaluate(() => window.__graphs.pipeline.nodes('.silent').map((n) => n.id()))).toEqual(['prometheus']);
    expect(await hits()).toBe(0);
    await expect(page.locator('[data-past="true"]')).toHaveCount(1);
    // play runs the clock to the end
    await page.locator('#play').click();
    await expect(page.locator('#play')).toHaveText('Playing');
    await expect(page.locator('#play')).toHaveText('Play');
    await expect(page.locator('[data-past="false"]')).toHaveCount(0);
    expect(query(page).has('at')).toBe(false);
    // a longer hold delays the alert pipeline's page
    await page.locator('#break').selectOption('grafana');
    const paged = () => page.locator('[data-event="page"] time').textContent();
    const before = await paged();
    await page.locator('#hold').selectOption('900');
    expect(query(page).get('hold')).toBe('900');
    expect(await paged()).not.toBe(before);
    await page.locator('#at').fill(await page.locator('#at').getAttribute('max'));
    expect(query(page).has('at')).toBe(false);
  });

  test('every failure at a glance links into the simulator', async ({ page }) => {
    await open(page, 'observability.html');
    const rows = page.locator('#failures-table tbody tr');
    const options = p.nodes.length + new Set(p.nodes.map((n) => n.host).filter((h) => data.hosts.some((x) => x.name === h))).size;
    await expect(rows).toHaveCount(options);
    const ntfy = rows.filter({ hasText: /^ntfy/ });
    await expect(ntfy).toContainText(pipelineImpact(p, 'ntfy').notifiedBy);
    await save(page);
    await ntfy.getByRole('link', { name: 'simulate' }).click();
    await page.waitForURL(/break=ntfy/);
    await expect(page.locator('#break')).toHaveValue('ntfy');
  });
});

test.describe('observability alerts', () => {
  test('severity filters the rules from the select, the URL and a bar of the chart', async ({ page }) => {
    const rows = page.locator('#alerts-table tbody tr');
    const visible = page.locator('#alerts-table tbody tr:not([hidden])');
    // the chart redraws on every choice; without motion its bars are where the click lands
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, 'observability.html');
    const all = await rows.count();
    expect(all).toBe(data.observability.alerts.length);
    await page.locator('#severity').selectOption('page');
    const pages = data.observability.alerts.filter((a) => a.severity === 'page').length;
    await expect(visible).toHaveCount(pages);
    expect(query(page).get('severity')).toBe('page');
    await reload(page);
    await expect(page.locator('#severity')).toHaveValue('page');
    await expect(visible).toHaveCount(pages);
    const { s, g, y } = await page.evaluate(() => {
      const opt = window.__charts['chart-alerts'].getOption();
      const s = opt.series.findIndex((x) => x.name === 'warning');
      const g = opt.series[s].data.findIndex((v) => v.value > 0);
      return { s, g, y: opt.series.slice(0, s + 1).reduce((t, x) => t + x.data[g].value, 0) - 0.5 };
    });
    const at = await point(page, 'chart-alerts', { seriesIndex: s }, [g, y]);
    await page.mouse.click(at.x, at.y);
    await expect(page.locator('#severity')).toHaveValue('warning');
    await page.mouse.click(at.x, at.y);
    await expect(page.locator('#severity')).toHaveValue('');
    await expect(visible).toHaveCount(all);
    await maximizeAndEscape(page, 'chart-alerts');
    await open(page, 'observability.html?severity=bogus');
    await expect(page.locator('#severity')).toHaveValue('');
  });
});
