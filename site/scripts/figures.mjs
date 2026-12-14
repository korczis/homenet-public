// Figures for the public README, rendered at build time from the public data:
// ECharts server-side rendering (SVG) for charts, Cytoscape (headless layout) for graphs.
// Deterministic: no animation, no randomness, fixed sizes, so `readme.mjs --check` can compare.
import * as echarts from 'echarts';
import cytoscape from 'cytoscape';
import {
  graphElements, observability, ecosystemGraph, ringLayout, linkKinds, PALETTE,
} from '../src/lib/model.mjs';
import { KINDS, entities } from '../src/lib/routes.mjs';

const INK = '#111827';
const MUTED = '#6b7280';
const GRID = '#e5e7eb';
const FONT = 'Inter, Segoe UI, Helvetica, Arial, sans-serif';
const C = PALETTE.light;

export function renderEcharts(option, width = 720, height = 320) {
  const chart = echarts.init(null, null, { renderer: 'svg', ssr: true, width, height });
  chart.setOption({
    animation: false,
    color: C,
    backgroundColor: '#ffffff',
    textStyle: { color: INK, fontFamily: FONT },
    ...option,
  });
  // zrender numbers its instances per process; make ids independent of how many charts came before.
  const ids = new Map();
  const svg = chart.renderToSVGString().replace(/zr\d+-(cls-)?(\w+)/g, (m) => {
    if (!ids.has(m)) ids.set(m, `zr0-${m.includes('-cls-') ? 'cls-' : ''}${ids.size}`);
    return ids.get(m);
  });
  chart.dispose();
  return `${svg}\n`;
}

const axis = { axisLine: { lineStyle: { color: GRID } }, axisLabel: { color: MUTED }, splitLine: { lineStyle: { color: GRID } } };

export function rolesFigure(data) {
  const o = observability(data);
  return renderEcharts({
    title: { text: 'Machines, agents and paging by role', left: 10, top: 6, textStyle: { fontSize: 14, color: INK } },
    legend: { top: 8, right: 10, textStyle: { color: MUTED } },
    grid: { left: 40, right: 16, top: 50, bottom: 30 },
    xAxis: { type: 'category', data: o.roles, ...axis },
    yAxis: { type: 'value', minInterval: 1, ...axis },
    series: [
      { type: 'bar', name: 'machines', data: o.hostsByRole, label: { show: true, position: 'top' } },
      { type: 'bar', name: 'with an agent', data: o.agentsByRole },
      { type: 'bar', name: 'may page', data: o.pagingByRole },
    ],
  });
}

export function osFigure(data) {
  const o = observability(data);
  return renderEcharts({
    title: { text: 'Operating systems and architectures', left: 10, top: 6, textStyle: { fontSize: 14, color: INK } },
    series: [{
      type: 'sunburst', radius: ['12%', '88%'], center: ['50%', '55%'], data: o.os, nodeClick: false,
      label: { color: INK, fontSize: 11, textBorderColor: '#fff', textBorderWidth: 2 },
      levels: [{}, { label: { rotate: 'tangential' } }, { label: { rotate: 'tangential', fontSize: 10 } }],
    }],
  }, 420, 360);
}

export function languagesFigure(eco) {
  const langs = eco.totals.languages;
  return renderEcharts({
    title: { text: 'Primary languages of the public GitHub repositories', left: 10, top: 6, textStyle: { fontSize: 14, color: INK } },
    grid: { left: 90, right: 40, top: 40, bottom: 24 },
    yAxis: { type: 'category', inverse: true, data: langs.map((l) => l.language), ...axis },
    xAxis: { type: 'value', minInterval: 1, ...axis },
    series: [{ type: 'bar', data: langs.map((l) => l.repos), label: { show: true, position: 'right' } }],
  }, 720, 360);
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const round = (n) => Math.round(n * 10) / 10;

// A graph as SVG from node positions: edges first, then nodes and labels.
export function graphSvg({ nodes, edges, width, height, title, legend = [] }) {
  const xs = nodes.map((n) => n.x);
  const ys = nodes.map((n) => n.y);
  const pad = 60;
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const spanX = Math.max(1, Math.max(...xs) - minX);
  const spanY = Math.max(1, Math.max(...ys) - minY);
  const top = 60;
  const sx = (x) => round(pad + ((x - minX) / spanX) * (width - 2 * pad));
  const sy = (y) => round(top + pad / 2 + ((y - minY) / spanY) * (height - top - pad));
  const at = new Map(nodes.map((n) => [n.id, { x: sx(n.x), y: sy(n.y) }]));
  const out = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="${FONT}">`,
    `<rect width="100%" height="100%" fill="#ffffff"/>`,
    `<text x="10" y="22" font-size="14" font-weight="bold" fill="${INK}">${esc(title)}</text>`,
  ];
  legend.forEach((l, i) => {
    const x = 10 + i * 130;
    out.push(`<line x1="${x}" y1="38" x2="${x + 22}" y2="38" stroke="${l.color}" stroke-width="3"${l.dash ? ` stroke-dasharray="${l.dash}"` : ''}/>`,
      `<text x="${x + 28}" y="42" font-size="11" fill="${MUTED}">${esc(l.label)}</text>`);
  });
  for (const e of edges) {
    const a = at.get(e.source);
    const b = at.get(e.target);
    out.push(`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${e.color}" stroke-width="2"${e.dash ? ` stroke-dasharray="${e.dash}"` : ''}/>`);
  }
  for (const n of nodes) {
    const p = at.get(n.id);
    out.push(`<circle cx="${p.x}" cy="${p.y}" r="${n.r}" fill="${n.color}"/>`,
      `<text x="${p.x}" y="${round(p.y + n.r + 13)}" font-size="11" text-anchor="middle" fill="${INK}">${esc(n.label)}</text>`);
  }
  out.push('</svg>');
  return `${out.join('\n')}\n`;
}

const KIND_STYLE = {
  wire: { color: C[0] },
  'slow-wire': { color: C[0], dash: '6 4' },
  wifi: { color: C[1], dash: '6 4' },
  tailnet: { color: C[2], dash: '2 3' },
};
const ROLE_COLOR = { gateway: C[1], 'switch-ap': C[3], nas: C[6], workstation: C[4], server: C[0], virtual: MUTED };

export function topologyFigure(data) {
  const els = graphElements(data, null);
  const root = data.hosts.find((h) => h.role === 'gateway')?.name || 'internet';
  const cy = cytoscape({
    headless: true,
    styleEnabled: false,
    elements: els,
    layout: { name: 'breadthfirst', roots: [root], boundingBox: { x1: 0, y1: 0, w: 900, h: 420 }, animate: false },
  });
  const nodes = cy.nodes().map((n) => ({
    id: n.id(), label: n.id(), x: n.position('x'), y: n.position('y'),
    r: 8 + Math.sqrt(n.degree()) * 2.5, color: ROLE_COLOR[n.data('role')] || C[0],
  }));
  const edges = cy.edges().map((e) => ({ source: e.data('source'), target: e.data('target'), ...KIND_STYLE[e.data('kind')] }));
  cy.destroy();
  return graphSvg({
    nodes, edges, width: 900, height: 460, title: 'Topology (laid out by Cytoscape)',
    legend: linkKinds(data).map((k) => ({ label: k.kind, ...KIND_STYLE[k.kind] })),
  });
}

export function ecosystemFigure(eco) {
  const g = ecosystemGraph(eco, eco.center);
  const pos = ringLayout(g.nodes.map((n) => n.name), g.edges, g.center, 200);
  const EDGE = [C[2], C[1], C[6], C[3], C[5]];
  const relColor = Object.fromEntries(g.kinds.map((k, i) => [k.key, EDGE[i % EDGE.length]]));
  const cy = cytoscape({
    headless: true,
    styleEnabled: false,
    elements: [
      ...g.nodes.map((n) => ({ data: { id: n.name, center: n.center, supervised: n.supervised, degree: n.degree } })),
      ...g.edges.map((e, i) => ({ data: { id: `e${i}`, source: e.from, target: e.to, kind: e.kind } })),
    ],
    layout: { name: 'preset', positions: (n) => pos[n.id()], animate: false },
  });
  const nodes = cy.nodes().map((n) => ({
    id: n.id(), label: n.id(), x: n.position('x'), y: n.position('y'),
    r: n.data('center') ? 14 : 7 + Math.sqrt(n.degree()) * 1.5,
    color: n.data('center') ? C[7] : (n.data('supervised') ? C[0] : C[4]),
  }));
  // Frequent kinds first, so a rare relation is drawn on top of a common one.
  const rank = Object.fromEntries(g.kinds.map((k, i) => [k.key, i]));
  const edges = cy.edges().map((e) => ({ source: e.data('source'), target: e.data('target'), kind: e.data('kind'), color: relColor[e.data('kind')] }))
    .sort((a, b) => rank[a.kind] - rank[b.kind]);
  cy.destroy();
  return graphSvg({
    nodes, edges, width: 900, height: 640, title: 'homenet among related public repositories (Cytoscape preset layout)',
    legend: g.kinds.map((k) => ({ label: k.key, color: relColor[k.key] })),
  });
}

// What the core measured: average round trip per machine over the LAN and the tailnet.
export function measuredFigure(data) {
  const m = data.measured;
  const hosts = m.hosts.filter((h) => h.name !== m.vantage);
  const avg = (p) => (p && p.rtt_ms ? p.rtt_ms.avg : null);
  return renderEcharts({
    title: { text: `Round trip from ${m.vantage}, ${m.measured_at} (fping; a gap is a machine that did not answer)`, left: 10, top: 6, textStyle: { fontSize: 14, color: INK } },
    legend: { top: 30, right: 10, textStyle: { color: MUTED } },
    grid: { left: 10, right: 60, top: 60, bottom: 10, containLabel: true },
    xAxis: { type: 'value', name: 'ms', nameTextStyle: { color: MUTED }, ...axis },
    yAxis: { type: 'category', inverse: true, data: hosts.map((h) => h.name), ...axis, axisLabel: { color: INK } },
    series: [['LAN', 'lan'], ['tailnet', 'tailnet']].map(([name, k]) => ({ name, type: 'bar', barMaxWidth: 14, label: { show: true, position: 'right', color: INK, formatter: (p) => (p.value === null || p.value === undefined ? '' : `${p.value} ms`) }, data: hosts.map((h) => avg(h[k])) })),
  }, 720, 60 + hosts.length * 34);
}

// The way out: round trip per traceroute hop from the core to the internet.
export function hopsFigure(data) {
  const m = data.measured;
  const hops = [{ name: m.vantage, rtt_ms: 0 }, ...m.internet.hops];
  return renderEcharts({
    title: { text: `The way out: ${m.internet.hops.length} hops from ${m.vantage} to the internet (traceroute; unnamed hops are numbered)`, left: 10, top: 6, textStyle: { fontSize: 14, color: INK } },
    grid: { left: 50, right: 20, top: 50, bottom: 70 },
    xAxis: { type: 'category', data: hops.map((h) => h.name), ...axis, axisLabel: { color: MUTED, rotate: 40 } },
    yAxis: { type: 'value', name: 'ms', nameTextStyle: { color: MUTED }, ...axis },
    series: [{ type: 'line', connectNulls: true, symbolSize: 8, lineStyle: { width: 2 }, label: { show: true, position: 'top', color: INK, fontSize: 10, formatter: (p) => (p.value === null ? '' : `${p.value}`) }, data: hops.map((h) => h.rtt_ms) }],
  }, 900, 340);
}

// Open TCP ports per machine (nmap connect scan): a cell is a port that answered.
export function portsFigure(data) {
  const m = data.measured;
  const hosts = m.hosts.filter((h) => h.services.length);
  const ports = [...new Set(hosts.flatMap((h) => h.services.map((s) => s.port)))].sort((a, b) => a - b);
  const cells = hosts.flatMap((h, y) => h.services.map((s) => [ports.indexOf(s.port), y, 1]));
  return renderEcharts({
    title: { text: `Open TCP ports seen from ${m.vantage} (nmap, ${cells.length} in all)`, left: 10, top: 6, textStyle: { fontSize: 14, color: INK } },
    grid: { left: 90, right: 20, top: 44, bottom: 60 },
    xAxis: { type: 'category', data: ports.map(String), ...axis, axisLabel: { color: MUTED, rotate: 60, fontSize: 10 }, splitArea: { show: false } },
    yAxis: { type: 'category', data: hosts.map((h) => h.name), ...axis, axisLabel: { color: INK } },
    visualMap: { show: false, min: 0, max: 1, inRange: { color: [C[0]] } },
    series: [{ type: 'heatmap', data: cells, itemStyle: { borderColor: '#ffffff', borderWidth: 2 } }],
  }, 900, 80 + hosts.length * 30);
}

// Pages per kind of thing: the size of the site's catalogue.
export function catalogueFigure(index, kinds) {
  const rows = kinds.map((k) => ({ name: k.plural, value: [...index.values()].filter((e) => e.kind === k.kind).length }));
  return renderEcharts({
    title: { text: `${index.size} entity pages, one per thing in the data`, left: 10, top: 6, textStyle: { fontSize: 14, color: INK } },
    grid: { left: 10, right: 40, top: 40, bottom: 10, containLabel: true },
    xAxis: { type: 'value', ...axis },
    yAxis: { type: 'category', inverse: true, data: rows.map((r) => r.name), ...axis, axisLabel: { color: INK } },
    series: [{ type: 'bar', barMaxWidth: 14, label: { show: true, position: 'right', color: INK }, data: rows.map((r) => r.value) }],
  }, 720, 50 + rows.length * 26);
}

export function figures(data, eco) {
  const index = entities(data, eco);
  const measured = data.measured ? { 'measured.svg': measuredFigure(data), 'hops.svg': hopsFigure(data), 'ports.svg': portsFigure(data) } : {};
  return {
    ...measured,
    'catalogue.svg': catalogueFigure(index, KINDS),
    'topology.svg': topologyFigure(data),
    'roles.svg': rolesFigure(data),
    'os.svg': osFigure(data),
    'ecosystem.svg': ecosystemFigure(eco),
    'languages.svg': languagesFigure(eco),
  };
}
