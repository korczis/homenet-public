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
import { KIND, RELATION_KINDS } from '../../src/lib/routes.mjs';
import { GRAPH_LABEL_GAP } from '../../components/sections/charts.ts';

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
    for (let i = 0; i < data.count(); i++) {
      const symbol = data.getItemGraphicEl(i).childAt(0);
      const s = symbol.getBoundingRect().clone();
      s.applyTransform(symbol.getComputedTransform());
      nodes.push(s.width / s.height);
    }
    chart.getZr().storage.getDisplayList(true).forEach((d) => {
      const text = d.style && d.style.text;
      if (typeof text !== 'string' || !text || d.ignore || d.invisible || (d.style.opacity ?? 1) < 0.01) return;
      const r = d.getBoundingRect().clone();
      r.applyTransform(d.getComputedTransform());
      out.push({ text, x: r.x, y: r.y, w: r.width, h: r.height });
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
