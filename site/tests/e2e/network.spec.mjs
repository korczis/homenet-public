// Network (network.html) in a real browser: the topology lab (kind filter, layout, node panel,
// algoglyph paths lit on the graph) and the what-if (stop a node, cut a link) recomputed in the
// browser, checked against an independent run of the same Dijkstra from src/lib/model.mjs.
import {
  test, expect, open, drawn, reload, query, clickNode, clickEdge, marked, maximizeAndEscape, toggleTheme, data,
} from './fixtures.mjs';
import { nodes, summary, linkKinds, shortestPath, algoglyphPaths } from '../../src/lib/model.mjs';

const s = summary(data);
const id = (l) => `${l.from}--${l.to}`;

// The oracle: the machines that reach one of `to` before, and none of them after stopping and
// cutting.
const without = (stop, cut = []) => ({ ...data, links: data.links.filter((l) => !stop.includes(l.from) && !stop.includes(l.to) && !cut.includes(id(l))) });
const losers = (to, stop, cut = []) => data.hosts
  .filter((h) => !stop.includes(h.name) && [to].flat().some((t) => shortestPath(data, h.name, t)))
  .filter((h) => ![to].flat().filter((t) => !stop.includes(t)).some((t) => shortestPath(without(stop, cut), h.name, t)))
  .map((h) => h.name);

// The lab applies the address after hydration; wait until the graph shows it.
const settle = (page) => drawn(page, 'topology');

async function go(page, path) {
  await open(page, path);
  await settle(page);
}

// The ids the topology marks with `cls`, nodes and edges together.
const classed = (page, cls) => marked(page, 'topology', cls);

test.describe('algoglyph paths', () => {
  test('a chosen path lights up on the topology and survives a reload', async ({ page }) => {
    const g = algoglyphPaths(data);
    const via = g.routes.find((r) => r.path.includes('tailnet'));
    const state = page.locator('#route-result [data-route-state]');
    await go(page, 'network.html');
    await expect(state).toHaveAttribute('data-route-state', 'none');
    await page.locator('#route-to').selectOption(via.to);
    await page.locator('#route-from').selectOption(via.from);
    await expect(state).toHaveAttribute('data-route-path', via.path.join(' '));
    await expect(state).toContainText(`cost ${via.cost}`);
    await expect(page.locator('#route-result a')).toHaveAttribute('href', /algoglyph/);
    const lit = async () => ({
      nodes: await marked(page, 'topology', 'route', 'nodes'),
      edges: (await marked(page, 'topology', 'route', 'edges')).length,
    });
    await expect.poll(async () => (await lit()).nodes.sort()).toEqual([...via.path].sort());
    expect((await lit()).edges).toBe(via.path.length - 1);
    expect(query(page).get('from')).toBe(via.from);
    await reload(page);
    await settle(page);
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
    await go(page, 'network.html?from=bogus&to=bogus');
    await expect(page.locator('#route-from')).toHaveValue('');
    await expect(page.locator('#route-to')).toHaveValue(g.to[0]);
  });
});

test.describe('network', () => {
  test('draws every node and link, filters by kind, and keeps the view in the address', async ({ page }) => {
    await go(page, 'network.html');
    const count = () => page.evaluate(() => [window.__graphs.topology.nodes().length, window.__graphs.topology.edges().length]);
    expect(await count()).toEqual([nodes(data).length, data.links.length]);
    const [first] = linkKinds(data);
    await page.locator(`#kind-filter input[value="${first.kind}"]`).uncheck();
    await expect.poll(count).toEqual([nodes(data).length, data.links.length - first.links]);
    expect(query(page).get('kinds').split(',')).not.toContain(first.kind);
    await page.locator('#layout').selectOption('concentric');
    expect(query(page).get('layout')).toBe('concentric');
    await expect(page.locator('#topology')).toHaveAttribute('data-layout', 'rings');
    await page.locator('#layout').selectOption('cose');
    await expect(page.locator('#topology')).toHaveAttribute('data-layout', 'force');
    await reload(page);
    await settle(page);
    expect(await count()).toEqual([nodes(data).length, data.links.length - first.links]);
    await expect(page.locator('#layout')).toHaveValue('cose');
    await expect(page.locator(`#kind-filter input[value="${first.kind}"]`)).not.toBeChecked();
  });

  test('clicking a machine opens its panel; neighbours and the background navigate', async ({ page }) => {
    await go(page, 'network.html');
    await expect(page.locator('#node-empty')).toContainText('No node chosen');
    // the machines only the tailnet joins stand apart from the tree, a green dot marks every
    // tailnet machine, and no link is labelled until a machine is chosen
    const tailnetOnly = data.hosts.filter((h) => data.links.every((l) => (l.from !== h.name && l.to !== h.name) || l.kind === 'tailnet')).map((h) => h.name);
    const look = () => page.evaluate((away) => {
      const g = window.__graphs.topology;
      const tree = g.nodes().filter((n) => !away.includes(n) && n !== 'tailnet');
      return {
        labelled: g.labelled(),
        ringed: document.querySelectorAll('#topology [data-graph-node][data-badges~="tailnet"]').length,
        // under the tree, or beside it: the packer takes the lower drawing
        apart: Math.max(...tree.map((n) => g.box(n).y + g.box(n).height)) <= Math.min(...away.map((n) => g.box(n).y))
          || Math.max(...tree.map((n) => g.box(n).x + g.box(n).width)) <= Math.min(...away.map((n) => g.box(n).x)),
        coreEdges: g.edges().filter((e) => e.split('--').includes('core')).sort(),
      };
    }, tailnetOnly);
    const before = await look();
    expect(before.labelled).toEqual([]);
    expect(before.ringed).toBe(s.tailnet);
    expect(tailnetOnly.length).toBeGreaterThan(0);
    expect(before.apart).toBe(true);
    await clickNode(page, 'topology', 'core');
    await expect(page.locator('[data-panel-title]')).toHaveText('core');
    expect(query(page).get('node')).toBe('core');
    await expect.poll(async () => (await look()).labelled).toEqual(before.coreEdges);
    const core = data.hosts.find((x) => x.name === 'core');
    for (const svc of core.services) {
      await expect(page.locator('[data-panel-services]')).toContainText(svc);
      await expect(page.locator('#host-table')).toContainText(svc);
    }
    await page.locator('#node-panel h3').click();
    await page.locator('[data-node-link="tailnet"]').click();
    await expect(page.locator('[data-panel-title]')).toHaveText('tailnet');
    await expect(page.locator('#node-panel')).toContainText('virtual node');
    // the chosen machine is ringed and every machine beyond its neighbours fades
    expect(await classed(page, 'selected')).toEqual(['tailnet']);
    expect((await marked(page, 'topology', 'faded', 'nodes')).length).toBeGreaterThan(0);
    // a Ctrl (or Cmd) click on a machine opens its own page in a new tab, through its link
    const node = page.locator('#topology [data-graph-node="core"]');
    const [tab] = await Promise.all([page.context().waitForEvent('page'), node.click({ modifiers: ['ControlOrMeta'] })]);
    await expect.poll(() => tab.url()).toMatch(/host-core\.html$/);
    await tab.close();
    await expect(page.locator('[data-panel-title]')).toHaveText('tailnet');
    const blank = await page.evaluate(() => window.__graphs.topology.empty());
    await page.mouse.click(blank.x, blank.y);
    await expect(page.locator('#node-panel')).toBeHidden();
    expect(query(page).has('node')).toBe(false);
  });

  test('a deep link selects a machine, Ctrl + wheel zooms, the frame maximizes', async ({ page }) => {
    await go(page, 'network.html?node=nas&kinds=bogus,wire');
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

test.describe('what if', () => {
  const sw = data.hosts.find((h) => h.role === 'switch-ap').name;

  test('stopping a machine names who loses the internet and DNS, and survives a reload', async ({ page }) => {
    // the machine whose stop takes the internet from the most others: a backup link may spare
    // the ones behind a switch, so it is derived, never named
    const hub = data.hosts.map((h) => h.name).reduce((a, b) => (losers('internet', [b]).length > losers('internet', [a]).length ? b : a));
    const noNet = losers('internet', [hub]);
    const noDns = losers(data.dns.resolvers, [hub]);
    expect(noNet.length).toBeGreaterThan(0);
    await go(page, 'network.html');
    await expect(page.locator('#whatif')).toContainText('Nothing is taken away');
    await expect(page.locator('#whatif-reset')).toBeDisabled();
    await page.locator('#whatif-stop').selectOption(hub);
    await expect(page.locator('[data-whatif-count="internet"]')).toHaveText(String(noNet.length));
    await expect(page.locator('[data-whatif-count="dns"]')).toHaveText(String(noDns.length));
    for (const n of noNet) await expect(page.locator(`#whatif-table [data-machine="${n}"]`)).toHaveAttribute('data-status', /no-internet/);
    for (const n of noDns) await expect(page.locator(`#whatif-table [data-machine="${n}"]`)).toHaveAttribute('data-status', /no-dns/);
    await expect(page.locator(`#whatif-table [data-machine="${hub}"]`)).toHaveAttribute('data-status', 'stopped');
    await expect.poll(() => classed(page, 'stopped')).toEqual([hub]);
    await expect.poll(() => classed(page, 'lost')).toEqual([...new Set([...noNet, ...noDns])].sort());
    expect(query(page).get('stop')).toBe(hub);
    await reload(page);
    await settle(page);
    await expect(page.locator('[data-whatif-count="internet"]')).toHaveText(String(noNet.length));
    await page.locator(`[data-restore="stop:${hub}"]`).click();
    await expect(page.locator('#whatif')).toContainText('Nothing is taken away');
    expect(query(page).has('stop')).toBe(false);
    await expect.poll(() => classed(page, 'lost')).toEqual([]);
  });

  test('the graph tools stop a node and cut a link; the path after the what-if is recomputed', async ({ page }) => {
    const g = algoglyphPaths(data);
    const gw = data.hosts.find((h) => h.role === 'gateway').name;
    const trunk = data.links.find((l) => [l.from, l.to].sort().join() === [gw, sw].sort().join());
    const route = g.routes.find((r) => r.path.includes(trunk.from) && r.path.includes(trunk.to));
    const after = shortestPath(without([], [id(trunk)]), route.from, route.to);
    await go(page, 'network.html');
    // Stop the tailnet by a click: the machines that meet home only through it lose everything.
    await page.locator('[data-tool="stop"]').click();
    expect(query(page).get('tool')).toBe('stop');
    await expect(page.locator('#tool-hint')).toContainText('Click a node to stop it');
    await clickNode(page, 'topology', 'tailnet');
    await expect(page.locator('[data-whatif-count="internet"]')).toHaveText(String(losers('internet', ['tailnet']).length));
    expect(query(page).get('stop')).toBe('tailnet');
    await clickNode(page, 'topology', 'tailnet');
    await expect(page.locator('#whatif')).toContainText('Nothing is taken away');
    // Cut the trunk by a click, and pick a path that used it.
    await page.locator('[data-tool="cut"]').click();
    await clickEdge(page, 'topology', id(trunk));
    expect(query(page).get('cut')).toBe(id(trunk));
    await expect.poll(() => classed(page, 'cut')).toEqual([id(trunk)]);
    await page.locator('#route-to').selectOption(route.to);
    await page.locator('#route-from').selectOption(route.from);
    const changed = page.locator('[data-whatif-route]');
    await expect(changed).toHaveAttribute('data-whatif-route', after.path.join(' '));
    await expect(changed).toContainText(`cost ${after.cost} (+${after.cost - route.cost})`);
    await expect.poll(async () => (await classed(page, 'route')).filter((x) => !x.includes('--')).sort()).toEqual([...after.path].sort());
    await expect(page.locator(`#whatif-table [data-machine="${sw}"]`)).toContainText('was');
    // Stopping the target leaves no path at all.
    await page.locator('#whatif-stop').selectOption(route.to);
    await expect(changed).toHaveAttribute('data-whatif-route', 'none');
    await expect(changed).toContainText('no path at all');
    await page.locator(`[data-restore="cut:${id(trunk)}"]`).click();
    await page.locator('#whatif-reset').click();
    expect(query(page).has('stop')).toBe(false);
    expect(query(page).has('cut')).toBe(false);
    // Outside the cut tool a click on a link changes nothing.
    await page.locator('[data-tool="inspect"]').click();
    await clickEdge(page, 'topology', id(trunk));
    expect(query(page).has('cut')).toBe(false);
  });

  test('the node panel cuts its links and stops its node; the select cuts any link', async ({ page }) => {
    const nasLink = data.links.find((l) => l.from === 'nas' || l.to === 'nas');
    const other = data.links.filter((l) => l.kind === 'tailnet').pop();
    await go(page, 'network.html?node=nas&stop=bogus&cut=bogus&tool=bogus&layout=bogus');
    await expect(page.locator('#layout')).toHaveValue('breadthfirst');
    await expect(page.locator('[data-tool="inspect"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#whatif')).toContainText('Nothing is taken away');
    await page.locator(`[data-cut-link="${id(nasLink)}"]`).click();
    await expect(page.locator(`[data-cut-link="${id(nasLink)}"]`)).toHaveText('restore link');
    await expect(page.locator('#whatif a', { hasText: '↔' })).toHaveAttribute('href', /^link-/);
    await page.locator(`[data-cut-link="${id(nasLink)}"]`).click();
    await expect(page.locator(`[data-cut-link="${id(nasLink)}"]`)).toHaveText('cut link');
    await page.locator('[data-panel-stop="nas"]').click();
    await expect(page.locator('[data-panel-stop="nas"]')).toHaveText('Start nas again');
    await page.locator('[data-panel-stop="nas"]').click();
    await page.locator('#whatif-cut').selectOption(id(other));
    expect(query(page).get('cut')).toBe(id(other));
    await expect(page.locator('#whatif-table [data-status="unchanged"]').first()).toBeVisible();
  });
});

test.describe('network on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('the lab fits the width and still answers a what-if', async ({ page }) => {
    await go(page, 'network.html');
    const [scroll, inner] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    expect(scroll).toBeLessThanOrEqual(inner);
    const box = await page.locator('#topology').boundingBox();
    expect(box.width).toBeGreaterThan(300);
    await expect(page.locator('[data-tool="cut"]')).toBeVisible();
    await page.locator('#whatif-stop').selectOption('tailnet');
    await expect(page.locator('[data-whatif-count="internet"]')).toHaveText(String(losers('internet', ['tailnet']).length));
  });
});

// Every node is readable: in every layout no node (its card, or its icon and name) overlaps
// another, read from the boxes the browser drew.
test.describe('topology nodes', () => {
  for (const layout of ['breadthfirst', 'concentric', 'cose']) {
    test(`no node overlaps another in the ${layout} layout`, async ({ page }) => {
      await go(page, `network.html?layout=${layout}`);
      const clashes = await page.evaluate(() => {
        const g = window.__graphs.topology;
        const hit = (a, b) => a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1 && a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1;
        const ns = g.nodes();
        return ns.flatMap((a, i) => ns.slice(i + 1).filter((b) => hit(g.box(a), g.box(b))).map((b) => `${a} / ${b}`));
      });
      expect(clashes).toEqual([]);
    });
  }
});

// The zoom buttons stand in a margin of their own: they cover no node of any graph.
test.describe('zoom buttons', () => {
  for (const [url, id] of [['network.html', 'topology'], ['network.html?layout=cose', 'topology'], ['tooling.html', 'route'], ['observability.html', 'pipeline'], ['ecosystem.html', 'eco-graph'], ['index.html', 'preview']]) {
    test(`cover no node of ${id} on ${url}`, async ({ page }) => {
      await open(page, url);
      await drawn(page, id);
      const under = () => page.evaluate((g) => {
        const c = document.querySelector(`#${g} [data-graph-tools]`).getBoundingClientRect();
        const h = window.__graphs[g];
        return h.nodes().filter((n) => { const b = h.box(n); return b.x < c.right && c.x < b.x + b.width && b.y < c.bottom && c.y < b.y + b.height; });
      }, id);
      await expect.poll(under).toEqual([]);
    });
  }
});
