// The relation graphs of the catalogues (rules, recipes, terms) as a reader sees them: the built
// page in a real browser, its real font and canvas, at a desktop and a phone width. The names the
// chart draws are read from the chart itself (zrender's display list, each text's box in canvas
// pixels after its transform), and no two of them may overlap or leave the box. Its nodes are drawn
// round: fitted to the box per axis, they were ellipses (1.8:1 on a desktop, 0.54:1 on a phone).
// tests/unit/graph-labels.test.mjs renders the same option server side, but with zrender's
// fallback metric and without the page's font it passed a graph whose names lay on top of each
// other on production (rules.html, 2026-12-18, the site's ECharts lacking LabelLayout, so
// hideOverlap did nothing); this test failed on that build.
import { test, expect, open } from './fixtures.mjs';
import { readFileSync } from 'node:fs';
import { COMPOSE, KIND, KINDS, RELATION_KINDS, entities, file } from '../../src/lib/routes.mjs';
import { GRAPH_LABEL_GAP, wrapped } from '../../components/sections/charts.ts';

const data = JSON.parse(readFileSync(new URL('../../../public/homenet.json', import.meta.url), 'utf8'));

const WIDTHS = [{ name: 'desktop', width: 1440, height: 900 }, { name: 'phone', width: 390, height: 844 }];

// The visible texts of the chart in the box `id`, once it has drawn and its motion has settled.
async function labels(page, id) {
  await expect(page.locator(`#${id}`)).toHaveAttribute('data-drawn', 'true');
  await page.waitForTimeout(1500);
  return page.evaluate((box) => {
    const chart = window.__charts[box];
    const el = document.getElementById(box);
    const out = [];
    // Each node's drawn symbol (not the edge arrows), as width / height on the canvas.
    const data = chart.getModel().getSeriesByIndex(0).getData();
    const nodes = [];
    const names = [];
    for (let i = 0; i < data.count(); i++) {
      const symbol = data.getItemGraphicEl(i).childAt(0);
      const s = symbol.getBoundingRect().clone();
      s.applyTransform(symbol.getComputedTransform());
      nodes.push(s.width / s.height);
      names.push(symbol.getTextContent());
    }
    chart.getZr().storage.getDisplayList(true).forEach((d) => {
      const text = d.style && d.style.text;
      if (typeof text !== 'string' || !text || d.ignore || d.invisible || (d.style.opacity ?? 1) < 0.01) return;
      const r = d.getBoundingRect().clone();
      r.applyTransform(d.getComputedTransform());
      // `node` says whose name this text is (-1: the name of an edge).
      out.push({ text, node: names.indexOf(d.parent), x: r.x, y: r.y, w: r.width, h: r.height });
    });
    return { labels: out, nodes, width: el.clientWidth, height: el.clientHeight };
  }, id);
}

const meet = (a, b, gap) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;

for (const kind of RELATION_KINDS) {
  for (const w of WIDTHS) {
    test(`the ${kind} graph draws its names apart and inside its box on a ${w.name}`, async ({ page }) => {
      await page.setViewportSize({ width: w.width, height: w.height });
      await open(page, KIND[kind].index);
      await page.locator('#relations').scrollIntoViewIfNeeded();
      const { labels: ls, nodes, width, height } = await labels(page, 'relations');
      expect(nodes.length, 'the graph draws its nodes').toBeGreaterThan(10);
      expect(nodes.filter((r) => r < 0.9 || r > 1.1), 'nodes drawn as ellipses').toEqual([]);
      expect(ls.length, 'the graph names its hubs').toBeGreaterThan(3);
      const touching = [];
      for (let i = 0; i < ls.length; i++) {
        for (let j = i + 1; j < ls.length; j++) {
          if (meet(ls[i], ls[j], GRAPH_LABEL_GAP - 1)) touching.push(`${ls[i].text} / ${ls[j].text}`);
        }
      }
      expect(touching, 'names drawn on top of each other').toEqual([]);
      const outside = ls.filter((l) => l.x < 0 || l.y < 0 || l.x + l.w > width + 1 || l.y + l.h > height + 1).map((l) => l.text);
      expect(outside, 'names leaving the box').toEqual([]);
    });
  }
}

// One page per kind whose graph is the ring around it: the one with the most neighbours that the
// chart still names in full.
const index = entities(data);
const list = [...index.values()];
const egoOf = (e) => COMPOSE[e.kind](e, data, index).find((s) => s?.component === 'ego');
const RINGS = KINDS.flatMap((k) => list.filter((e) => e.kind === k.kind).map((e) => ({ e, ego: egoOf(e) }))
  .filter((x) => x.ego && x.ego.nodes.length > 1 && x.ego.nodes.length <= 9)
  .sort((a, b) => b.ego.nodes.length - a.ego.nodes.length).slice(0, 1));

for (const w of WIDTHS) {
  test(`the graph around an entity keeps its names apart and inside its box on a ${w.name}`, async ({ page }) => {
    test.slow();
    expect(RINGS.length).toBeGreaterThan(5);
    await page.setViewportSize({ width: w.width, height: w.height });
    for (const { e, ego } of RINGS) {
      await open(page, file(e.kind, e.id));
      await page.locator('#ego').scrollIntoViewIfNeeded({ timeout: 10000 });
      const { labels: ls, nodes, width, height } = await labels(page, 'ego');
      expect(nodes.slice(0, ego.nodes.length).filter((r) => r < 0.9 || r > 1.1), `${file(e.kind, e.id)}: nodes drawn as ellipses`).toEqual([]);
      const own = ls.filter((l) => l.node >= 0);
      expect(own.map((l) => l.text), `${file(e.kind, e.id)}: the graph names its nodes`).toEqual(expect.arrayContaining(ego.nodes.flatMap((n) => wrapped(n.id).split('\n'))));
      const outside = own.filter((l) => l.x < 0 || l.y < 0 || l.x + l.w > width + 1 || l.y + l.h > height + 1).map((l) => l.text);
      expect(outside, `${file(e.kind, e.id)}: names leaving the box`).toEqual([]);
      const touching = own.flatMap((a, i) => own.slice(i + 1).filter((b) => a.node !== b.node && meet(a, b, 0)).map((b) => `${a.text} / ${b.text}`));
      expect(touching, `${file(e.kind, e.id)}: names drawn on top of each other`).toEqual([]);
    }
  });
}
