// The gestures of the graph component (components/viz/cytoscape/) in a real browser, with real
// touches: the page keeps one-finger and plain-wheel scrolling, also when a finger starts on a
// card; two fingers, Ctrl or Cmd + wheel, a mouse drag, the buttons and the keys move the graph;
// a tap chooses once and a scroll chooses nothing. Also: a graph loads only near the viewport, a
// library that does not load is said and the list stays, the legend is whole at 375 px, and
// every link leaves ink on the canvas.
import { test, expect, open, drawn, save, query, data } from './fixtures.mjs';

const handle = (page, id) => page.evaluate((g) => { const h = window.__graphs[g]; return { zoom: h.zoom(), pan: h.pan() }; }, id);
const scrolled = (page) => page.evaluate(() => Math.round(window.scrollY));
const frames = (page) => page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));

test.describe('gestures with a mouse and keys', () => {
  test('a drag, the buttons, the keys and a pinch move the graph; a plain wheel moves the page', async ({ page }) => {
    await open(page, 'network.html');
    await drawn(page, 'topology');
    const home = await handle(page, 'topology');
    const blank = await page.evaluate(() => window.__graphs.topology.empty());
    // a drag on the background moves the view by as much, and chooses nothing
    await page.mouse.move(blank.x, blank.y);
    await page.mouse.down();
    await page.mouse.move(blank.x + 40, blank.y + 25, { steps: 4 });
    await page.mouse.up();
    const dragged = await handle(page, 'topology');
    expect(Math.round(dragged.pan.x - home.pan.x)).toBe(40);
    expect(Math.round(dragged.pan.y - home.pan.y)).toBe(25);
    expect(query(page).has('node')).toBe(false);
    // the mouse is up: moving it moves nothing
    await page.mouse.move(blank.x + 80, blank.y + 80);
    expect(await handle(page, 'topology')).toEqual(dragged);
    // the buttons
    const tools = page.locator('#topology [data-graph-tools]');
    await tools.getByLabel('Fit the graph').click();
    expect(await handle(page, 'topology')).toEqual(home);
    await tools.getByLabel('Zoom in').click();
    expect((await handle(page, 'topology')).zoom).toBeCloseTo(home.zoom * 1.25, 5);
    await tools.getByLabel('Zoom out').click();
    expect((await handle(page, 'topology')).zoom).toBeCloseTo(home.zoom, 5);
    // the keys, from a node that has the focus; a browser shortcut is left alone
    await page.locator('#topology [data-graph-node="core"]').focus();
    for (const [key, dx, dy] of [['ArrowLeft', 60, 0], ['ArrowRight', -60, 0], ['ArrowUp', 0, 60], ['ArrowDown', 0, -60]]) {
      const before = await handle(page, 'topology');
      await page.keyboard.press(key);
      const after = await handle(page, 'topology');
      expect([Math.round(after.pan.x - before.pan.x), Math.round(after.pan.y - before.pan.y)], key).toEqual([dx, dy]);
    }
    for (const key of ['+', '=', '-']) await page.keyboard.press(key);
    expect((await handle(page, 'topology')).zoom).toBeCloseTo(home.zoom * 1.25, 5);
    await page.keyboard.press('x');
    await page.keyboard.press('0');
    expect(await handle(page, 'topology')).toEqual(home);
    // a trackpad's pinch is a wheel with Ctrl, Cmd + wheel does the same, and lines count as pixels
    const wheel = (init) => page.locator('#topology [data-graph-canvas]').dispatchEvent('wheel', { deltaY: -30, bubbles: true, cancelable: true, clientX: blank.x, clientY: blank.y, ...init });
    await wheel({});
    expect(await handle(page, 'topology')).toEqual(home);
    await wheel({ metaKey: true });
    expect((await handle(page, 'topology')).zoom).toBeCloseTo(home.zoom * Math.exp(0.1), 5);
    await wheel({ ctrlKey: true, deltaY: 3, deltaMode: 1 });
    expect((await handle(page, 'topology')).zoom).toBeCloseTo(home.zoom * Math.exp(0.1 - 0.16), 5);
  });

  test('a focused node that a zoom moved out of the box comes to its middle', async ({ page }) => {
    await open(page, 'network.html');
    await drawn(page, 'topology');
    const node = page.locator('#topology [data-graph-node="core"]');
    await node.focus();
    for (let i = 0; i < 20; i++) await page.keyboard.press('ArrowRight');
    await page.locator('#topology [data-graph-tools] button').first().focus();
    await node.focus();
    const off = await page.evaluate(() => {
      const [b, n] = [document.querySelector('#topology [data-graph-variant]').getBoundingClientRect(), window.__graphs.topology.box('core')];
      return [b.x + b.width / 2 - n.x - n.width / 2, b.y + b.height / 2 - n.y - n.height / 2].map((d) => Math.abs(Math.round(d)));
    });
    expect(off).toEqual([0, 0]);
  });

  test('pointing at a link shows that it can be clicked only where a click does something', async ({ page }) => {
    const trunk = data.links[0];
    const id = `${trunk.from}--${trunk.to}`;
    await open(page, 'network.html');
    await drawn(page, 'topology');
    const cursor = () => page.locator('#topology [data-graph-canvas]').evaluate((e) => e.style.cursor);
    const at = await page.evaluate((e) => window.__graphs.topology.edgePoint(e), id);
    // in steps, as a hand moves: Cytoscape drops the first move over its canvas
    await page.mouse.move(at.x, at.y, { steps: 3 });
    await expect.poll(cursor).toBe('pointer');
    const blank = await page.evaluate(() => window.__graphs.topology.empty());
    await page.mouse.move(blank.x, blank.y);
    await expect.poll(cursor).toBe('');
  });
});

test.describe('gestures with fingers', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  const fingers = async (page) => {
    const cdp = await page.context().newCDPSession(page);
    return (type, points = []) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  };

  test('one finger that starts on a card, or beside one, scrolls the page and chooses nothing', async ({ page }) => {
    await open(page, 'network.html');
    await drawn(page, 'topology');
    const touch = await fingers(page);
    const starts = {
      card: () => page.evaluate(() => { const h = window.__graphs.topology; const b = h.nodes().map((n) => h.box(n)).find((r) => r.y > 350 && r.bottom < 800); return [b.x + b.width / 2, b.y + 18]; }),
      background: () => page.evaluate(() => { const p = window.__graphs.topology.empty(); return [p.x, p.y]; }),
    };
    for (const [what, where] of Object.entries(starts)) {
      await page.locator('#topology').evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 300));
      await frames(page);
      const [x, y] = await where();
      const [top, view] = [await scrolled(page), await handle(page, 'topology')];
      await touch('touchStart', [[x, y]]);
      for (let d = 20; d <= 160; d += 20) await touch('touchMove', [[x, y - d]]);
      await touch('touchEnd');
      await expect.poll(() => scrolled(page), what).toBeGreaterThan(top + 80);
      expect(await handle(page, 'topology'), what).toEqual(view);
      expect(query(page).has('node'), what).toBe(false);
    }
  });

  test('two fingers zoom and move the graph, and Fit brings it back', async ({ page }) => {
    await open(page, 'network.html');
    await drawn(page, 'topology');
    const touch = await fingers(page);
    await page.locator('#topology').evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 100));
    await frames(page);
    const home = await handle(page, 'topology');
    const fit = page.locator('#topology').getByLabel('Fit the graph');
    await expect(fit).toHaveCount(0);
    const top = await scrolled(page);
    await touch('touchStart', [[150, 400], [230, 400]]);
    await touch('touchMove', [[130, 410], [250, 410]]);
    await touch('touchMove', [[110, 420], [270, 420]]);
    // one finger leaves first: what is left is not a tap
    await touch('touchEnd', [[110, 420]]);
    await touch('touchEnd');
    const pinched = await handle(page, 'topology');
    expect(pinched.zoom).toBeGreaterThan(home.zoom * 1.3);
    expect(await scrolled(page)).toBe(top);
    expect(query(page).has('node')).toBe(false);
    await fit.tap();
    expect(await handle(page, 'topology')).toEqual(home);
    await expect(fit).toHaveCount(0);
  });

  test('one tap on a link cuts it once; one tap on a machine opens its panel', async ({ page }) => {
    const trunk = data.links[0];
    const id = `${trunk.from}--${trunk.to}`;
    await open(page, 'network.html');
    await drawn(page, 'topology');
    await page.locator('[data-tool="cut"]').tap();
    await drawn(page, 'topology');
    await page.evaluate((e) => window.scrollBy(0, window.__graphs.topology.edgePoint(e).y - 400), id);
    await frames(page);
    const at = await page.evaluate((e) => window.__graphs.topology.edgePoint(e), id);
    await page.touchscreen.tap(at.x, at.y);
    await expect.poll(() => query(page).get('cut')).toBe(id);
    await frames(page);
    expect(query(page).get('cut')).toBe(id);
    await page.locator('[data-tool="inspect"]').tap();
    await page.locator('#topology [data-graph-node="core"]').tap();
    await expect.poll(() => query(page).get('node')).toBe('core');
  });
});

const VIEWS = [['', 'preview'], ['network.html', 'topology'], ['tooling.html', 'route'], ['observability.html', 'pipeline'], ['ecosystem.html', 'eco-graph']];

// The links whose line left no ink on the canvas: the pixels around the middle of each are read
// back, because a canvas of no height passes every question about positions.
const unpainted = (page, id) => page.evaluate((g) => {
  const h = window.__graphs[g];
  const layers = [...document.querySelectorAll(`#${g} [data-graph-canvas] canvas`)].map((c) => [c, c.getBoundingClientRect()]).filter(([, r]) => r.width && r.height);
  return h.edges().filter((e) => {
    const p = h.edgePoint(e);
    return !layers.some(([c, r]) => {
      const k = c.width / r.width;
      const around = c.getContext('2d').getImageData(Math.round((p.x - r.x - 7) * k), Math.round((p.y - r.y - 7) * k), Math.ceil(14 * k), Math.ceil(14 * k)).data;
      return around.some((v, i) => i % 4 === 3 && v > 0);
    });
  });
}, id);

test.describe('the drawing', () => {
  for (const [file, id] of VIEWS) {
    test(`every link of ${id} is painted, on a desktop and on a phone`, async ({ page }) => {
      for (const [width, variant] of [[1280, 'wide'], [390, 'narrow']]) {
        await page.setViewportSize({ width, height: 900 });
        await open(page, file);
        await drawn(page, id);
        await expect.poll(() => page.evaluate((g) => window.__graphs[g].variant, id)).toBe(variant);
        expect(await page.evaluate((g) => window.__graphs[g].edges().length, id)).toBeGreaterThan(0);
        await expect.poll(() => unpainted(page, id), `${id}, ${variant}`).toEqual([]);
      }
    });
  }
});

test.describe('loading and the legend', () => {
  const LIBRARY = '__________cytoscape_container';

  test('a graph further down the page loads its library only when the reader comes near', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 400 });
    let loaded = 0;
    page.on('response', async (r) => {
      if (r.request().resourceType() === 'script' && (await r.text().catch(() => '')).includes(LIBRARY)) loaded += 1;
    });
    await open(page, '');
    await page.waitForLoadState('networkidle');
    const far = await page.locator('#preview').evaluate((e) => e.getBoundingClientRect().top - window.innerHeight);
    expect(far, 'the preview opens further down than it loads').toBeGreaterThan(400);
    expect(loaded).toBe(0);
    await expect(page.locator('#preview [data-graph-node]')).toHaveCount(0);
    await drawn(page, 'preview');
    await expect.poll(() => loaded).toBe(1);
  });

  test('a library that does not load is said, and every node and link stays in a list', { annotation: { type: 'expect-errors' } }, async ({ page }) => {
    await page.route('**/_next/static/chunks/*.js', async (route) => {
      const res = await route.fetch();
      if ((await res.text()).includes(LIBRARY)) await route.abort();
      else await route.fulfill({ response: res });
    });
    await open(page, 'network.html');
    await page.locator('#topology').scrollIntoViewIfNeeded();
    await expect(page.locator('#topology [data-graph-error]')).toBeVisible();
    const lists = page.locator('#topology [data-graph-text] ul');
    await expect(lists.first().getByRole('link', { name: 'core', exact: true })).toBeVisible();
    await expect(lists.nth(1).locator('li')).not.toHaveCount(0);
  });

  for (const [file, id] of VIEWS) {
    test(`the legend of ${id} is whole at 375 px`, async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 812 });
      await open(page, file);
      await drawn(page, id);
      const cut = await page.evaluate((g) => {
        const box = document.getElementById(g).getBoundingClientRect();
        const lowest = Math.max(...window.__graphs[g].nodes().map((n) => window.__graphs[g].box(n).bottom));
        return [...document.querySelectorAll(`#${g} [data-graph-legend] li`)].filter((li) => {
          const r = li.getBoundingClientRect();
          return r.left < box.left - 1 || r.right > box.right + 1 || r.bottom > box.bottom + 1 || li.scrollWidth > li.clientWidth + 1 || r.top < lowest - 1;
        }).map((li) => li.textContent);
      }, id);
      expect(cut).toEqual([]);
      await save(page);
    });
  }
});
