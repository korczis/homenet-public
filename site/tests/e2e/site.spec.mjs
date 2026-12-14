// Every page in a real browser: real clicks on filters, selects and the graph canvas, deep links
// reloaded and compared, every frame maximized and restored with Escape. The same file runs
// against production with BASE_URL (and EXPECT_COMMIT to pin the served commit).
import { readFileSync } from 'node:fs';
import { test, expect, ready, save } from './fixtures.mjs';
import { existsSync } from 'node:fs';
import { nodes, summary, linkKinds, shortestPath, ecosystemGraph, installSteps, algoglyphPaths, positioning } from '../../src/lib/model.mjs';
import { PAGES, INSTALL } from '../../src/lib/pages.mjs';

const data = JSON.parse(readFileSync(new URL('../../../public/homenet.json', import.meta.url), 'utf8'));
const eco = JSON.parse(readFileSync(new URL('../../../public/ecosystem.json', import.meta.url), 'utf8'));
const s = summary(data);
const installer = new URL('../../../public/install.sh', import.meta.url);
const script = existsSync(installer) ? readFileSync(installer, 'utf8') : null;
const query = (page) => new URL(page.url()).searchParams;

async function open(page, path) {
  await save(page);
  await page.goto(path);
  await ready(page);
}

async function reload(page) {
  await save(page);
  await page.reload();
  await ready(page);
}

// Click a Cytoscape node where it is drawn on the canvas.
async function clickNode(page, graph, id) {
  // Scroll first and let the scroll events be delivered: Cytoscape maps a click through the
  // container offset it cached at the last scroll.
  await page.locator(`#${graph}`).scrollIntoViewIfNeeded();
  await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
  const p = await page.evaluate(([g, n]) => window.__graphs[g].getElementById(n).renderedPosition(), [graph, id]);
  await page.locator(`#${graph}`).click({ position: { x: p.x, y: p.y } });
}

async function maximizeAndEscape(page, id) {
  const button = page.locator(`[data-maximize="${id}"]`);
  await button.click();
  await expect(page.locator(`#frame-${id}`)).toHaveClass(/viz-max/);
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  expect(query(page).get('max')).toBe(id);
  await expect(page.locator('nav').first()).toHaveAttribute('inert', '');
  const box = await page.locator(`#${id}`).boundingBox();
  expect(box.width).toBeGreaterThan(page.viewportSize().width * 0.9);
  await page.keyboard.press('Escape');
  await expect(page.locator(`#frame-${id}`)).not.toHaveClass(/viz-max/);
  expect(query(page).has('max')).toBe(false);
  await expect(button).toBeFocused();
}

async function toggleTheme(page) {
  const dark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
  await page.locator('#theme-toggle').click();
  await expect(page.locator('html')).toHaveClass(dark ? /^(?!.*dark)/ : /dark/);
  await page.waitForFunction(() => document.body.dataset.mermaid !== undefined);
}

test.describe('shell', () => {
  test('every page loads, links to every other, and marks itself current', async ({ page }) => {
    for (const pg of PAGES) {
      await open(page, pg.file);
      await expect(page).toHaveTitle(`${pg.title} · homenet`);
      await expect(page.locator(`[data-nav="${pg.id}"]`)).toHaveAttribute('aria-current', 'page');
      await expect(page.locator('[data-nav]')).toHaveCount(PAGES.length);
    }
    await open(page, 'index.html');
    await save(page);
    await page.locator('[data-nav="network"]').click();
    await ready(page);
    expect(page.url()).toMatch(/network\.html$/);
  });

  test('the overview shows numbers derived from the data and a rendered diagram', async ({ page }) => {
    await open(page, '');
    const stats = await page.locator('[data-stat]').allTextContents();
    expect(stats).toEqual([s.hosts, s.resolvers, s.probes, s.adrs].map(String));
    const notes = await page.locator('[data-stat-note]').allTextContents();
    expect(notes).toHaveLength(4);
    expect(notes[0]).toContain(`${s.tailnet} of them reachable from anywhere`);
    expect(notes[3]).toContain(`${s.resolutions} findings acted on`);
    await expect(page.locator('main')).not.toContainText('1 gateway');
    await expect(page.locator('pre[data-mermaid] svg')).toHaveCount(1);
    await toggleTheme(page);
    await reload(page);
    await expect(page.locator('html')).toHaveClass(/dark/);
    await expect(page.locator('#theme-toggle-light-icon')).toBeVisible();
    await toggleTheme(page);
  });

  test('the mobile menu opens the sidebar drawer', async ({ page }) => {
    await page.setViewportSize({ width: 400, height: 800 });
    await open(page, '');
    await page.locator('#toggleSidebarMobile').click();
    await expect(page.locator('#sidebar')).toBeInViewport();
  });

  test('a page whose data does not load says so', async ({ page }) => {
    test.info().annotations.push({ type: 'expect-errors' });
    await page.route('**/data/homenet.json', (r) => r.fulfill({ status: 500, body: 'no' }));
    await page.goto('');
    await page.waitForFunction(() => document.body.dataset.ready === 'error');
  });

  test('the viz layer refuses a hidden chart box', async ({ page }) => {
    await open(page, 'observability.html');
    const msg = await page.evaluate(async () => {
      const layer = await import('./js/client/layer.mjs');
      try { layer.ecInit('nope'); return 'created'; } catch (e) { return e.message; }
    });
    expect(msg).toMatch(/hidden or missing/);
  });

  test('the served commit is the expected one', async ({ page }) => {
    test.skip(!process.env.EXPECT_COMMIT, 'only when a commit is pinned');
    const res = await page.request.get('revision.txt');
    expect((await res.text()).trim()).toBe(process.env.EXPECT_COMMIT);
    await open(page, '');
    await expect(page.locator('[data-commit]')).toHaveText(process.env.EXPECT_COMMIT);
  });
});

test.describe('algoglyph paths', () => {
  test('a chosen path lights up on the topology and survives a reload', async ({ page }) => {
    const g = algoglyphPaths(data);
    const via = g.routes.find((r) => r.path.includes('tailnet'));
    const state = page.locator('#route-result [data-route-state]');
    await open(page, 'network.html');
    await expect(state).toHaveAttribute('data-route-state', 'none');
    await page.locator('#route-to').selectOption(via.to);
    await page.locator('#route-from').selectOption(via.from);
    await expect(state).toHaveAttribute('data-route-path', via.path.join(' '));
    await expect(state).toContainText(`cost ${via.cost}`);
    await expect(page.locator('#route-result a')).toHaveAttribute('href', /algoglyph/);
    const lit = () => page.evaluate(() => ({
      nodes: window.__graphs.topology.nodes('.route').map((n) => n.id()),
      edges: window.__graphs.topology.edges('.route').length,
    }));
    expect((await lit()).nodes.sort()).toEqual([...via.path].sort());
    expect((await lit()).edges).toBe(via.path.length - 1);
    expect(query(page).get('from')).toBe(via.from);
    await reload(page);
    await expect(state).toHaveAttribute('data-route-path', via.path.join(' '));
    await page.locator('input[name="kind"][value="tailnet"]').uncheck();
    await expect(state).toContainText('hidden by the kind filter');
    await page.locator('input[name="kind"][value="tailnet"]').check();
    await page.locator('#route-from').selectOption(via.to);
    await expect(state).toHaveAttribute('data-route-state', 'missing');
    await page.locator('#route-from').selectOption(via.from);
    await clickNode(page, 'topology', via.to);
    await expect(page.locator('#route-from')).toHaveValue('');
    await expect(state).toHaveAttribute('data-route-state', 'none');
    await expect(page.locator('[data-panel-title]')).toHaveText(via.to);
    await open(page, 'network.html?from=bogus&to=bogus');
    await expect(page.locator('#route-from')).toHaveValue('');
    await expect(page.locator('#route-to')).toHaveValue(g.to[0]);
  });
});

test.describe('network', () => {
  test('draws every node and link, filters by kind, and keeps the view in the address', async ({ page }) => {
    await open(page, 'network.html');
    const count = () => page.evaluate(() => [window.__graphs.topology.nodes().length, window.__graphs.topology.edges().length]);
    expect(await count()).toEqual([nodes(data).length, data.links.length]);
    const [first] = linkKinds(data);
    await page.locator(`#kind-filter input[value="${first.kind}"]`).uncheck();
    await expect.poll(count).toEqual([nodes(data).length, data.links.length - first.links]);
    expect(query(page).get('kinds').split(',')).not.toContain(first.kind);
    await page.locator('#layout').selectOption('concentric');
    expect(query(page).get('layout')).toBe('concentric');
    await page.locator('#layout').selectOption('cose');
    await reload(page);
    expect(await count()).toEqual([nodes(data).length, data.links.length - first.links]);
    await expect(page.locator('#layout')).toHaveValue('cose');
    await expect(page.locator(`#kind-filter input[value="${first.kind}"]`)).not.toBeChecked();
  });

  test('clicking a machine opens its panel; neighbours and the background navigate', async ({ page }) => {
    await open(page, 'network.html');
    const look = () => page.evaluate(() => {
      const cy = window.__graphs.topology;
      const x = (id) => cy.getElementById(id).position('x');
      const tree = cy.nodes().not('.virtual').filter((n) => n.connectedEdges().not('.kind-tailnet').nonempty());
      const away = cy.nodes().not('.virtual').filter((n) => n.connectedEdges().not('.kind-tailnet').empty());
      return {
        labelled: cy.edges().filter((e) => e.style('label') !== '').map((e) => e.id()).sort(),
        ringed: cy.nodes('.on-tailnet').length,
        rightOfTree: Math.max(...tree.map((n) => n.position('x'))) < Math.min(x('tailnet'), ...away.map((n) => n.position('x'))),
        coreEdges: cy.getElementById('core').connectedEdges().map((e) => e.id()).sort(),
      };
    });
    const before = await look();
    expect(before.labelled).toEqual([]);
    expect(before.ringed).toBe(s.tailnet);
    expect(before.rightOfTree).toBe(true);
    await clickNode(page, 'topology', 'core');
    await expect(page.locator('[data-panel-title]')).toHaveText('core');
    expect(query(page).get('node')).toBe('core');
    const after = await look();
    expect(after.labelled).toEqual(after.coreEdges);
    const core = data.hosts.find((x) => x.name === 'core');
    for (const svc of core.services) {
      await expect(page.locator('[data-panel-services]')).toContainText(svc);
      await expect(page.locator(`#host-table [data-service="${svc}"]`)).toBeVisible();
    }
    await page.locator('#node-panel h3').click();
    await page.locator('[data-node-link="tailnet"]').click();
    await expect(page.locator('[data-panel-title]')).toHaveText('tailnet');
    await expect(page.locator('#node-panel')).toContainText('virtual node');
    const box = await page.locator('#topology').boundingBox();
    await page.locator('#topology').click({ position: { x: 5, y: box.height - 5 } });
    await expect(page.locator('#node-panel')).toBeHidden();
    expect(query(page).has('node')).toBe(false);
  });

  test('a deep link selects a machine, Ctrl + wheel zooms, the frame maximizes', async ({ page }) => {
    await open(page, 'network.html?node=nas&kinds=bogus,wire');
    await expect(page.locator('[data-panel-title]')).toHaveText('nas');
    const zoom = () => page.evaluate(() => window.__graphs.topology.zoom());
    const before = await zoom();
    const box = await page.locator('#topology').boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, -200);
    expect(await zoom()).toBe(before);
    await page.keyboard.down('Control');
    await page.mouse.wheel(0, -200);
    await page.mouse.wheel(0, 100);
    await page.keyboard.up('Control');
    expect(await zoom()).not.toBe(before);
    await maximizeAndEscape(page, 'topology');
    await toggleTheme(page);
    await toggleTheme(page);
  });

  test('?max= opens a frame maximized', async ({ page }) => {
    await open(page, 'network.html?max=topology');
    await expect(page.locator('#frame-topology')).toHaveClass(/viz-max/);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await expect(page.locator('#frame-topology')).not.toHaveClass(/viz-max/);
    await open(page, 'network.html?max=nothing');
    await expect(page.locator('.viz-max')).toHaveCount(0);
  });
});

test.describe('dns', () => {
  const [primary, secondary] = data.dns.resolvers;
  const lanClient = data.hosts.find((h) => h.attachment === 'lan').name;

  test('the simulator answers by view and fails over', async ({ page }) => {
    await open(page, 'dns.html');
    await expect(page.locator('[data-answer]')).toHaveAttribute('data-answer', 'tailnet');
    await page.locator('#dns-client').selectOption(lanClient);
    await expect(page.locator('[data-answer]')).toHaveAttribute('data-answer', 'lan');
    await page.locator(`input[name="down"][value="${primary}"]`).check();
    await expect(page.locator('#dns-sim')).toHaveAttribute('data-resolver', secondary);
    await page.locator(`input[name="down"][value="${secondary}"]`).check();
    await expect(page.locator('[data-answer]')).toHaveAttribute('data-answer', 'none');
    await page.waitForTimeout(100);
    expect(query(page).get('down').split(',').sort()).toEqual([primary, secondary].sort());
    await reload(page);
    await expect(page.locator('[data-answer]')).toHaveAttribute('data-answer', 'none');
    await expect(page.locator('#dns-client')).toHaveValue(lanClient);
    await maximizeAndEscape(page, 'dns-sim');
    await toggleTheme(page);
    await toggleTheme(page);
  });

  test('a subnet router is named for a LAN-only target, and bad parameters fall back', async ({ page }) => {
    const lanOnly = data.hosts.find((h) => !h.tailnet).name;
    await open(page, `dns.html?client=nobody&target=${lanOnly}&down=${primary},bogus`);
    await expect(page.locator('#dns-answer')).toContainText(`subnet router ${secondary}`);
    await open(page, 'dns.html?target=nobody');
    await expect(page.locator('#dns-target')).toHaveValue(primary);
  });

  test('reduced motion draws the answer without animating', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, 'dns.html');
    await page.waitForFunction(() => window.__p5.frameCount > 2);
  });
});

test.describe('observability', () => {
  test('every registered chart renders, regroups, and round-trips its parameter', async ({ page }) => {
    await open(page, 'observability.html');
    for (const id of ['chart-hosts', 'chart-os', 'chart-coverage', 'chart-probes']) {
      const w = await page.locator(`#${id} canvas`).evaluate((c) => c.width);
      expect(w, id).toBeGreaterThan(0);
    }
    await page.locator('#group-by').selectOption('os');
    expect(query(page).get('by')).toBe('os');
    await reload(page);
    await expect(page.locator('#group-by')).toHaveValue('os');
    await maximizeAndEscape(page, 'chart-os');
    await toggleTheme(page);
    await toggleTheme(page);
    await open(page, 'observability.html?by=bogus');
    await expect(page.locator('#group-by')).toHaveValue('role');
  });

  test('reduced motion turns chart animation off', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, 'observability.html');
    await expect(page.locator('#chart-probes canvas')).toHaveCount(1);
  });
});

test.describe('observability pipeline', () => {
  test('breaking a part greys out what goes silent and names who finds out', async ({ page }) => {
    await open(page, 'observability.html');
    await expect(page.locator('[data-impact]')).toHaveAttribute('data-impact', 'none');
    await page.locator('#break').selectOption('prometheus');
    await expect(page.locator('[data-impact]')).toHaveAttribute('data-impact', 'the watchdog');
    expect(await page.evaluate(() => window.__graphs.pipeline.nodes('.silent').length)).toBeGreaterThan(1);
    await page.locator('#break').selectOption('ntfy');
    await expect(page.locator('[data-impact]')).toHaveAttribute('data-impact', 'nobody');
    await page.locator('#break').selectOption('grafana');
    await expect(page.locator('[data-impact]')).toHaveAttribute('data-impact', 'the alert pipeline');
    await page.locator('#break').selectOption(data.dns.resolvers[0]);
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
    await expect(page.locator('#break')).toHaveValue(data.dns.resolvers[0]);
    await maximizeAndEscape(page, 'pipeline');
    await open(page, 'observability.html?break=bogus&part=bogus');
    await expect(page.locator('#break')).toHaveValue('');
    await expect(page.locator('#pipeline-panel')).toBeHidden();
  });
});

test.describe('observability alerts', () => {
  test('severity filters the rules from the select, the URL and a bar of the chart', async ({ page }) => {
    const rows = page.locator('#alerts-table tbody tr');
    const visible = page.locator('#alerts-table tbody tr:not([hidden])');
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
    await page.locator('#frame-chart-alerts').scrollIntoViewIfNeeded();
    const at = await page.evaluate(async () => {
      const echarts = await import('echarts');
      const chart = echarts.getInstanceByDom(document.getElementById('chart-alerts'));
      const opt = chart.getOption();
      const s = opt.series.findIndex((x) => x.name === 'warning');
      const g = opt.series[s].data.findIndex((v) => v > 0);
      const [x, y] = chart.convertToPixel({ seriesIndex: s }, [g, opt.series.slice(0, s + 1).reduce((t, x) => t + x.data[g], 0) - 0.5]);
      return { x, y };
    });
    await page.locator('#chart-alerts').click({ position: at });
    await expect(page.locator('#severity')).toHaveValue('warning');
    await page.locator('#chart-alerts').click({ position: at });
    await expect(page.locator('#severity')).toHaveValue('');
    await expect(visible).toHaveCount(all);
    await maximizeAndEscape(page, 'chart-alerts');
    await open(page, 'observability.html?severity=bogus');
    await expect(page.locator('#severity')).toHaveValue('');
  });
});

test.describe('how it compares', () => {
  test('a category filters the market from the select, the URL and a bar; the statement is on the landing page', async ({ page }) => {
    const c = positioning(data);
    const rows = page.locator('#market-table tbody tr');
    const visible = page.locator('#market-table tbody tr:not([hidden])');
    await open(page, '');
    await expect(page.locator('#positioning-statement')).toContainText('not a product');
    await page.locator('#positioning-statement a[href="compare.html"]').click();
    await ready(page);
    await expect(rows).toHaveCount(c.market.length);
    await expect(page.locator('#resolutions-table tbody tr')).toHaveCount(c.resolutions.length);
    await expect(page.locator('#advantages li')).toHaveCount(c.advantages.length);
    await expect(page.locator('#not-claims li')).toHaveCount(c.notClaims.length);
    const [top] = c.categories;
    await page.locator('#category').selectOption(top.key);
    await expect(visible).toHaveCount(top.value);
    expect(query(page).get('category')).toBe(top.key);
    await reload(page);
    await expect(page.locator('#category')).toHaveValue(top.key);
    await expect(visible).toHaveCount(top.value);
    const last = c.categories[c.categories.length - 1];
    await page.locator('#frame-chart-market').scrollIntoViewIfNeeded();
    const at = await page.evaluate(async (name) => {
      const echarts = await import('echarts');
      const chart = echarts.getInstanceByDom(document.getElementById('chart-market'));
      const cats = chart.getOption().yAxis[0].data;
      const i = cats.indexOf(name);
      const [x, y] = chart.convertToPixel({ seriesIndex: 0 }, [chart.getOption().series[0].data[i].value - 0.5, i]);
      return { x, y };
    }, last.key);
    await page.locator('#chart-market').click({ position: at });
    await expect(page.locator('#category')).toHaveValue(last.key);
    await expect(visible).toHaveCount(last.value);
    await page.locator('#chart-market').click({ position: at });
    await expect(page.locator('#category')).toHaveValue('');
    await expect(visible).toHaveCount(c.market.length);
    await toggleTheme(page);
    await maximizeAndEscape(page, 'chart-market');
    await open(page, 'compare.html?category=bogus');
    await expect(page.locator('#category')).toHaveValue('');
  });
});

test.describe('install', () => {
  test('shows the one-liner, the steps and the script, and copies the command', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await open(page, 'install.html');
    await expect(page.locator('#install-cmd')).toHaveText(INSTALL);
    await expect(page.locator('[data-step]')).toHaveCount(installSteps(script, data).length);
    await expect(page.locator('pre[data-mermaid]')).toHaveCount(0);
    await expect(page.locator('#hub-gets li')).toHaveCount(5);
    if (script) await expect(page.locator('#install-source')).toBeVisible();
    else await expect(page.getByText('not published yet')).toBeVisible();
    const res = await page.request.get('install.sh');
    expect(res.status()).toBe(script ? 200 : 404);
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
});

test.describe('decisions', () => {
  test('renders every ADR from Markdown and the verdict chart', async ({ page }) => {
    await open(page, 'decisions.html');
    await expect(page.locator('#decisions-md table tbody tr')).toHaveCount(data.adrs.length);
    await expect(page.locator('#decisions-md')).toContainText(`${s.resolutions}`);
    await expect(page.locator('#chart-verdicts canvas')).toHaveCount(1);
    await maximizeAndEscape(page, 'chart-verdicts');
    await toggleTheme(page);
    await toggleTheme(page);
  });
});

test.describe('tooling', () => {
  const away = data.hosts.filter((h) => h.attachment === 'tailnet').pop().name;
  const nas = data.hosts.find((h) => h.role === 'nas').name;

  test('the route finder runs Dijkstra on the chosen endpoints and kinds', async ({ page }) => {
    await open(page, 'tooling.html');
    const best = shortestPath(data, away, nas);
    await expect(page.locator('[data-route]')).toHaveAttribute('data-route', best.path.join('>'));
    await expect(page.locator('[data-route]')).toHaveAttribute('data-cost', String(best.cost));
    await expect(page.locator('[data-choke]')).toBeVisible();
    const hits = await page.evaluate(() => window.__graphs.route.elements('.hit').length);
    expect(hits).toBe(best.path.length + best.hops.length);
    await page.locator('input[name="route-kind"][value="tailnet"]').uncheck();
    await expect(page.locator('[data-route]')).toHaveAttribute('data-route', 'none');
    for (const k of linkKinds(data)) await page.locator(`input[name="route-kind"][value="${k.kind}"]`).uncheck();
    await expect(page.locator('#route-result')).toContainText('no link kinds');
    await page.locator('input[name="route-kind"][value="tailnet"]').check();
    await page.locator('#route-from').selectOption('core');
    await page.locator('#route-to').selectOption('pi');
    expect(query(page).get('from')).toBe('core');
    await reload(page);
    await expect(page.locator('[data-route]')).toHaveAttribute('data-route', shortestPath(data, 'core', 'pi', ['tailnet']).path.join('>'));
    await maximizeAndEscape(page, 'route');
    await toggleTheme(page);
    await toggleTheme(page);
  });

  test('unknown endpoints in the address fall back to the defaults', async ({ page }) => {
    await open(page, 'tooling.html?from=x&to=y');
    await expect(page.locator('#route-from')).toHaveValue(away);
    await expect(page.locator('#route-to')).toHaveValue(nas);
  });
});

test.describe('ecosystem', () => {
  const g = ecosystemGraph(eco, eco.center);

  test('homenet sits in the middle of its related repositories; filters and clicks work', async ({ page }) => {
    await open(page, 'ecosystem.html');
    const count = () => page.evaluate(() => window.__graphs['eco-graph'].nodes().length);
    expect(await count()).toBe(g.nodes.length);
    const centre = await page.evaluate((c) => window.__graphs['eco-graph'].getElementById(c).position(), eco.center);
    expect(centre).toEqual({ x: 0, y: 0 });
    const [top] = g.kinds;
    await page.locator(`#relation-filter input[value="${top.key}"]`).uncheck();
    await expect.poll(count).toBeLessThan(g.nodes.length);
    await reload(page);
    await expect(page.locator(`#relation-filter input[value="${top.key}"]`)).not.toBeChecked();
    await page.locator(`#relation-filter input[value="${top.key}"]`).check();
    const target = g.nodes.find((n) => !n.center).name;
    await clickNode(page, 'eco-graph', target);
    const card = page.locator(`#repo-${target.replace(/[^A-Za-z0-9-]/g, '-')}`);
    await expect(card).toHaveClass(/ring-4/);
    await expect(card).not.toHaveClass(/ring-4/, { timeout: 4000 });
    await expect(page.locator('#chart-languages canvas')).toHaveCount(1);
    await expect(page.locator('[id^="repo-"]')).toHaveCount(eco.repos.length);
    await maximizeAndEscape(page, 'eco-graph');
    await maximizeAndEscape(page, 'chart-languages');
    await toggleTheme(page);
    await toggleTheme(page);
  });
});
