// The relation graphs of the catalogues (rules, recipes, terms) are judged as a reader sees them:
// each is rendered from the site's own data by ECharts (SVG, server side, the box sizes the page
// gives it on a desktop and a phone), and no two visible labels may overlap or leave the box.
// The owner named "things overlap" a defect (rules.html, 2026-12-18: dozens of names on top of
// each other at 1440 px); this test fails on that graph option.
import { describe, expect, it } from 'vitest';
import { SVGRenderer } from 'echarts/renderers';
import { DEFAULT_TEXT_WIDTH_MAP } from 'zrender/lib/core/platform.js';

const { site } = await import('../../src/data.ts');
const { relationGraph, RELATION_KINDS } = await import('../../src/lib/routes.mjs');
const { graphOption, fitAspect, GRAPH_MARGIN, GRAPH_LABELS, GRAPH_LABEL_GAP } = await import('../../components/sections/charts.ts');
// The site's own ECharts registry plus the SVG renderer. This server-side reading uses zrender's
// fallback metric, not the page's font, and passed a build whose names overlapped on production;
// tests/e2e/graph-labels.spec.mjs reads the drawn chart in a real browser and is the gate.
const { echarts } = await import('../../components/viz/echarts.client.ts');
echarts.use([SVGRenderer]);

const theme = { dark: false, palette: ['#1a56db', '#e3a008', '#0e9f6e', '#e02424', '#7e3af2', '#ff5a1f', '#16bdca', '#d61f69'], ink: '#111827', muted: '#6b7280', grid: '#e5e7eb', surface: '#ffffff' };
// The graph box: h-[32rem] (512 px) inside the page column at 1440 px and at 390 px.
const BOXES = [{ name: 'desktop', width: 1104, height: 512 }, { name: 'phone', width: 358, height: 512 }];

// Visible label boxes from the SVG ECharts renders: the translate of each <text>, its anchor, and
// the advance of each character from zrender's own sans-serif metric table, the metric ECharts'
// hideOverlap uses when no canvas is present (a browser measures the real font the same way, so
// the overlap check judges exactly what the chart guarantees). The box check widens it by
// FONT_SLACK, because the side margins are the option's own and must hold for the page's Inter,
// which runs wider than the table's Helvetica.
export const FONT_SLACK = 1.1;
const advance = (text, size, slack = 1) => [...text].reduce((w, c) => w + (DEFAULT_TEXT_WIDTH_MAP[c] ?? 1) * size, 0) * slack;
export function labelBoxes(svg, slack = 1) {
  const boxes = [];
  for (const m of svg.matchAll(/<text\b([^>]*)>([^<]*)<\/text>/g)) {
    const attrs = m[1];
    const text = m[2];
    if (!text.trim() || /opacity="0"|display="none"/.test(attrs)) continue;
    const t = /transform="(?:translate\(|matrix\(1,0,0,1,)([-\d.e]+)[ ,]([-\d.e]+)\)"/.exec(attrs);
    if (!t) continue;
    const size = Number((/font-size:([\d.]+)px/.exec(attrs) || /font-size="([\d.]+)/.exec(attrs) || [0, 12])[1]);
    const w = advance(text, size, slack);
    const anchor = (/text-anchor="(\w+)"/.exec(attrs) || [0, 'start'])[1];
    const x0 = Number(t[1]) - (anchor === 'middle' ? w / 2 : anchor === 'end' ? w : 0);
    const baseline = (/dominant-baseline="(\w+)"/.exec(attrs) || [0, 'alphabetic'])[1];
    const y0 = Number(t[2]) - (baseline === 'central' || baseline === 'middle' ? size / 2 : baseline === 'hanging' ? 0 : size);
    boxes.push({ text, x0, y0, x1: x0 + w, y1: y0 + size });
  }
  return boxes;
}

// Two names closer than `gap` pixels count as overlapping: they read as one run of text.
export function overlaps(boxes, gap = 0) {
  const pairs = [];
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i];
      const b = boxes[j];
      const g = gap / 2;
      if (a.x0 - g < b.x1 + g && b.x0 - g < a.x1 + g && a.y0 - g < b.y1 + g && b.y0 - g < a.y1 + g) pairs.push(`${a.text} / ${b.text}`);
    }
  }
  return pairs;
}

function render(option, box) {
  const chart = echarts.init(null, null, { renderer: 'svg', ssr: true, width: box.width, height: box.height });
  chart.setOption(option);
  const svg = chart.renderToSVGString();
  chart.dispose();
  return svg;
}

const s = site();

describe('relation graphs show their names without overlap', () => {
  for (const kind of RELATION_KINDS) {
    const props = relationGraph(s.data, s.index, kind);
    for (const box of BOXES) {
      it(`${kind}: ${props.nodes.length} nodes at ${box.name} width`, () => {
        const option = graphOption({ nodes: props.nodes, edges: props.edges }, theme, box);
        const svg = render(option, box);
        const named = (b) => !option.legend.data.includes(b.text);
        const labels = labelBoxes(svg).filter(named);
        expect(overlaps(labels, GRAPH_LABEL_GAP - 1)).toEqual([]);
        const outside = labelBoxes(svg, FONT_SLACK).filter(named).filter((b) => b.x0 < 0 || b.y0 < 0 || b.x1 > box.width || b.y1 > box.height).map((b) => b.text);
        expect(outside).toEqual([]);
        // Names are shown at all: the most connected nodes keep a permanent label.
        if (props.edges.length) expect(labels.length).toBeGreaterThan(0);
      });
    }
  }

  it('a name drops its group prefix unless that makes two names equal; the hubs keep theirs', () => {
    const nodes = [
      { id: 'fleet.a', name: 'fleet.a', href: '1.html', group: 'fleet' },
      { id: 'project.a', name: 'project.a', href: '2.html', group: 'project' },
      { id: 'fleet.b', name: 'fleet.b', href: '3.html', group: 'fleet' },
      ...Array.from({ length: GRAPH_LABELS + 3 }, (_, i) => ({ id: `n${i}`, name: `n${i}`, href: 'n.html', group: 'g' })),
    ];
    const edges = nodes.slice(1).map((n) => ({ source: 'fleet.b', target: n.id, kind: 'builds on' }));
    const data = graphOption({ nodes, edges }, theme).series[0].data;
    const byId = new Map(data.map((d) => [d.id, d]));
    expect(byId.get('fleet.a').label.formatter).toBe('fleet.a');
    expect(byId.get('project.a').label.formatter).toBe('project.a');
    expect(byId.get('fleet.b').label.formatter).toBe('b');
    expect(data.filter((d) => d.label.show)).toHaveLength(GRAPH_LABELS);
    expect(byId.get('fleet.b').label.show).toBe(true);
    expect(byId.get('fleet.a').label.show).toBe(false);
    // The same graph lays out the same way every time.
    expect(graphOption({ nodes, edges }, theme).series[0].data.map((d) => [d.x, d.y])).toEqual(data.map((d) => [d.x, d.y]));
  });

  it('the layout is stretched to the plot area of its box, and kept without a box', () => {
    const pos = new Map([['a', { x: -1, y: -1 }], ['b', { x: 1, y: 1 }], ['c', { x: 0, y: 0 }]]);
    const box = { width: 1000, height: 472 };
    const fit = fitAspect(pos, box);
    const w = box.width * (1 - 2 * GRAPH_MARGIN.side), h = box.height - GRAPH_MARGIN.top - GRAPH_MARGIN.bottom;
    expect((fit.get('b').x - fit.get('a').x) / (fit.get('b').y - fit.get('a').y)).toBeCloseTo(w / h, 9);
    expect(fit.get('c')).toEqual({ x: 0, y: 0 });
    expect(fitAspect(pos)).toBe(pos);
    expect(fitAspect(pos, { width: 0, height: 0 })).toBe(pos);
    const line = new Map([['a', { x: 0, y: 0 }], ['b', { x: 0, y: 3 }]]);
    expect(fitAspect(line, box)).toBe(line);
    const option = graphOption({ nodes: [{ id: 'a', name: 'a', href: 'a.html', group: 'g' }], edges: [] }, theme, box);
    expect(option.series[0].preserveAspect).toBe(true);
  });

  it('the measure sees an overlap when two labels share a place', () => {
    const svg = '<svg><text transform="matrix(1,0,0,1,10,20)" style="font-size:12px">majordomus.one</text>'
      + '<text transform="matrix(1,0,0,1,30,22)" style="font-size:12px">majordomus.two</text>'
      + '<text transform="translate(500 22)" text-anchor="middle" dominant-baseline="central" style="font-size:12px">far</text>'
      + '<text transform="matrix(1,0,0,1,40,22)" opacity="0">hidden</text></svg>';
    const boxes = labelBoxes(svg);
    expect(boxes.map((b) => b.text)).toEqual(['majordomus.one', 'majordomus.two', 'far']);
    expect(overlaps(boxes)).toEqual(['majordomus.one / majordomus.two']);
    expect(overlaps([{ text: 'a', x0: 0, y0: 0, x1: 10, y1: 10 }, { text: 'b', x0: 12, y0: 0, x1: 20, y1: 10 }], 4)).toEqual(['a / b']);
  });
});
