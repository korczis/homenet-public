// Observability (observability.html) in a real browser: the "break a part" simulator (the
// layered pipeline, what goes silent, the timeline, play and scrub, the hold), every failure at a
// glance, the alert rules filtered by severity, and the charts of what is watched.
import { test, expect, save, open, drawn, reload, query, clickNode, marked, point, maximizeAndEscape, toggleTheme, data } from './fixtures.mjs';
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
    // first with the navigation cancelled: the document stays, and so does the coverage of the click
    await page.evaluate(() => {
      window.__asked = new Promise((ok) => navigation.addEventListener('navigate', (e) => { e.preventDefault(); ok(e.destination.url); }, { once: true }));
    });
    await page.mouse.click(at.x, at.y);
    const target = new RegExp(`role-${role}\\.html$`);
    expect(await page.evaluate(() => window.__asked)).toMatch(target);
    await save(page);
    await page.mouse.click(at.x, at.y);
    await page.waitForURL(target);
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
    await drawn(page, 'pipeline');
    await expect(page.locator('[data-impact]')).toHaveAttribute('data-impact', 'none');
    await expect(page.locator('#pipeline-timeline')).toHaveCount(0);
    await page.locator('#break').selectOption('prometheus');
    await expect(page.locator('[data-impact]')).toHaveAttribute('data-impact', 'the watchdog');
    expect((await marked(page, 'pipeline', 'silent', 'nodes')).length).toBeGreaterThan(1);
    expect(await marked(page, 'pipeline', 'broken', 'nodes')).toEqual(['prometheus']);
    await page.locator('#break').selectOption('ntfy');
    await expect(page.locator('[data-impact]')).toHaveAttribute('data-impact', 'nobody');
    await expect(page.locator('[data-event="lost"]')).toHaveCount(1);
    await page.locator('#break').selectOption('grafana');
    await expect(page.locator('[data-impact]')).toHaveAttribute('data-impact', 'the alert pipeline');
    await page.locator('#break').selectOption(core);
    await expect(page.locator('[data-impact]')).toHaveAttribute('data-impact', 'the watchdog');
    // which edges say what flows: every data edge always, a watch edge only when its part is chosen
    const kindOf = Object.fromEntries(p.edges.map((e, i) => [`p${i}`, e.kind]));
    const watchdogWatch = p.edges.filter((e) => e.kind === 'watch' && (e.from === 'watchdog' || e.to === 'watchdog')).length;
    const labels = async () => {
      const on = await page.evaluate(() => window.__graphs.pipeline.labelled());
      return { watch: on.filter((e) => kindOf[e] === 'watch').length, data: on.filter((e) => kindOf[e] === 'data').length,
        dataAll: p.edges.filter((e) => e.kind === 'data').length, watchdogWatch };
    };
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
    // the keyboard reaches every part, with a page or without one, and Enter chooses it
    await expect(page.locator('#pipeline a[data-graph-node]:not([href])')).toHaveCount(0);
    for (const id of p.nodes.map((n) => n.id)) {
      const part = page.locator(`#pipeline [data-graph-node="${id}"]`);
      await part.focus();
      await expect(part).toBeFocused();
      await page.keyboard.press('Enter');
      await expect.poll(() => query(page).get('part')).toBe(id);
    }
    await page.locator('#part-close').click();
    await expect(page.locator('#pipeline-panel')).toBeHidden();
    await maximizeAndEscape(page, 'pipeline');
    await toggleTheme(page);
    // every part says the machine it runs on, in either theme
    await expect(page.locator('#pipeline [data-graph-node="prometheus"] [data-graph-sub]')).toHaveText(p.nodes.find((n) => n.id === 'prometheus').host);
    await toggleTheme(page);
    await open(page, 'observability.html?break=bogus&part=bogus&hold=7&at=x');
    await expect(page.locator('#break')).toHaveValue('');
    await expect(page.locator('#hold')).toHaveValue('180');
    await expect(page.locator('#pipeline-panel')).toBeHidden();
  });

  test('the pipeline graph fills its box: no empty band above or below it', async ({ page }) => {
    await open(page, 'observability.html');
    await drawn(page, 'pipeline');
    await expect.poll(() => page.evaluate(() => window.__graphs?.pipeline?.nodes().length)).toBe(p.nodes.length);
    const gaps = () => page.evaluate(() => {
      const g = window.__graphs.pipeline;
      const r = document.querySelector('#pipeline [data-graph-variant]').getBoundingClientRect();
      const bs = g.nodes().map((n) => g.box(n));
      const [x1, y1] = [Math.min(...bs.map((b) => b.x)), Math.min(...bs.map((b) => b.y))];
      const [x2, y2] = [Math.max(...bs.map((b) => b.x + b.width)), Math.max(...bs.map((b) => b.y + b.height))];
      return { top: y1 - r.y, bottom: r.bottom - y2, left: x1 - r.x, right: r.right - x2, height: r.height };
    });
    // the box takes the graph's proportions, so the fit is tight on both axes
    await expect.poll(async () => { const g = await gaps(); return Math.max(g.top, g.bottom) < g.height * 0.2; }).toBe(true);
    const g = await gaps();
    expect(Math.abs(g.top - g.bottom)).toBeLessThan(20);
    expect(Math.min(g.left, g.right)).toBeGreaterThan(10);
    // the parts stand far enough apart for every label of an edge to be read
    const covered = await page.evaluate(() => {
      const g = window.__graphs.pipeline;
      const boxes = g.nodes().map((n) => [n, g.box(n)]);
      return [...document.querySelectorAll('#pipeline [data-edge-label]')].flatMap((l) => {
        const r = l.getBoundingClientRect();
        return boxes.filter(([, b]) => r.x < b.x + b.width - 2 && b.x < r.right - 2 && r.y < b.y + b.height - 2 && b.y < r.bottom - 2)
          .map(([n]) => `${l.textContent} / ${n}`);
      });
    });
    expect(covered).toEqual([]);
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
    const hits = async () => (await marked(page, 'pipeline', 'hit')).length;
    expect(await hits()).toBeGreaterThan(0);
    // the clock at zero: only the broken part is marked
    await page.locator('#at').fill('0');
    expect(query(page).get('at')).toBe('0');
    await expect(page.locator('[data-clock]')).toHaveText('0:00');
    expect(await marked(page, 'pipeline', 'silent', 'nodes')).toEqual(['prometheus']);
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
