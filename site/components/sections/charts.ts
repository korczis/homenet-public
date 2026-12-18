// ECharts options of the data-driven chart sections (ego, hops, bars), pure functions of the
// section's props and the theme tokens, so the same option is built in the browser and checked
// in the unit tests. Every mark that has a page carries its href; the layer opens it on click.
import type { Theme } from '../viz/layer.client';
import { forceLayout } from './force-layout';

export interface EgoProps {
  nodes: { id: string; href: string; center: boolean; kind: string }[];
  edges: { source: string; target: string; kind: string; cost: number }[];
}
export interface Hop { name: string | null; rtt_ms: number | null; href: string | null }
export interface HopsProps { series: { name: string; hops: Hop[] }[] }
export interface BarsProps { items: { name: string; href: string; values: (number | null)[] }[]; series: string[]; unit: string }

type Tip = { dataType?: string; data: { source?: string; target?: string; value?: string; name?: string } };

// The neighbourhood of one node, or of several (a link's two ends): the centres side by side in
// the middle, their neighbours on a ring wide enough to hold them.
// A crowded ring (more than CROWD neighbours) drops the names on its edges and any name that would
// overlap another; hovering a node shows both, and the static list carries every neighbour.
// A small ring sets no labelLayout at all: its mere presence moves the rotated edge names away.
const CROWD = 16;
// A name on at most LINES lines of about MAX letters, broken at its spaces and at a hyphen before a letter;
// a longer one ends in an ellipsis (the tooltip and the static list say it whole).
const MAX = 13;
const LINES = 3;
export function wrapped(name: string) {
  const lines: string[] = [];
  for (const part of name.split(/(?= )|(?<=-)(?=[a-z])/i)) {
    const last = lines.length - 1;
    if (last >= 0 && lines[last].length + part.length <= MAX) lines[last] += part;
    else lines.push(part.trimStart());
  }
  return lines.length > LINES ? `${lines.slice(0, LINES).join('\n')}…` : lines.join('\n');
}

export function egoOption(props: EgoProps, t: Theme) {
  const ring = props.nodes.filter((n) => !n.center);
  const centres = props.nodes.filter((n) => n.center);
  const radius = 100 + 60 * Math.max(centres.length - 1, 0);
  const crowded = ring.length > CROWD;
  // The ring starts at the top, or half a step after it when the count is even, so no neighbour
  // stands right below the middle, where the name of the middle is.
  const start = -Math.PI / 2 + (ring.length % 2 ? 0 : Math.PI / Math.max(ring.length, 1));
  const marks = props.nodes.map((n) => {
    const a = start + (2 * Math.PI * ring.indexOf(n)) / Math.max(ring.length, 1);
    const cx = (centres.indexOf(n) - (centres.length - 1) / 2) * 90;
    return {
      id: n.id, name: n.id, href: n.href, x: n.center ? cx : Math.cos(a) * radius, y: n.center ? 0 : Math.sin(a) * radius,
      symbolSize: n.center ? 52 : crowded ? 16 : 34, symbol: n.kind === 'node' ? 'diamond' : 'circle',
      itemStyle: { color: n.center ? t.palette[0] : t.palette[2], borderColor: t.surface, borderWidth: 2 },
      // Beside the mark, on the side away from the middle, and on the card's own colour.
      label: {
        show: true, color: t.ink, position: !n.center && Math.sin(a) < -0.01 ? 'top' : 'bottom', fontWeight: n.center ? 'bold' : 'normal',
        formatter: wrapped(n.id), backgroundColor: t.surface, padding: [1, 3],
      },
    };
  });
  // ECharts scales the layout to its outermost marks: two unseen corners keep the ring's size the
  // same for one neighbour as for ten.
  const nodes = [...marks, ...[-radius, radius].map((v) => ({ id: `corner ${v}`, name: '', x: v, y: v, symbolSize: 0, label: { show: false }, tooltip: { show: false } }))];
  const links = props.edges.map((e) => ({
    source: e.source, target: e.target, value: e.kind,
    lineStyle: { color: t.muted, width: Math.max(1, 4 - Math.log2(e.cost)), type: e.kind === 'tailnet' || e.kind === 'wifi' ? 'dashed' : 'solid', opacity: 0.8 },
    label: { show: !crowded, formatter: e.kind, color: t.muted, fontSize: 11 },
  }));
  return {
    tooltip: { formatter: (p: Tip) => (p.dataType === 'edge' ? `${p.data.source} ↔ ${p.data.target}: ${p.data.value}` : `${p.data.name}: open its page`) },
    series: [{ type: 'graph', layout: 'none', roam: 'move', left: 52, right: 52, top: 64, bottom: 64, preserveAspect: true, data: nodes, links, edgeLabel: { show: !crowded }, emphasis: { focus: 'adjacency', label: { show: true }, edgeLabel: { show: true } }, ...(crowded ? { labelLayout: { hideOverlap: true } } : {}), cursor: 'pointer' }],
  };
}

// Round-trip time per hop: x is the hop, y the milliseconds; a hop with a page opens it.
export function hopsOption(props: HopsProps, t: Theme) {
  const longest = props.series.reduce<Hop[]>((a, sr) => (sr.hops.length > a.length ? sr.hops : a), []);
  return {
    tooltip: { trigger: 'axis' },
    legend: { show: props.series.length > 1, textStyle: { color: t.muted } },
    grid: { left: 48, right: 24, top: 36, bottom: 64 },
    xAxis: { type: 'category', data: longest.map((h) => h.name), axisLabel: { color: t.muted, rotate: longest.length > 6 ? 35 : 0 }, axisLine: { lineStyle: { color: t.grid } } },
    yAxis: { type: 'value', name: 'ms', nameTextStyle: { color: t.muted }, axisLabel: { color: t.muted }, splitLine: { lineStyle: { color: t.grid } } },
    series: props.series.map((sr) => ({ name: sr.name, type: 'line', connectNulls: true, symbolSize: 10, cursor: 'pointer', data: sr.hops.map((h) => ({ value: h.rtt_ms, href: h.href })) })),
  };
}

// Horizontal bars, one per item (each a link to its entity), one series per measure.
export function barsOption(props: BarsProps, t: Theme) {
  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v: number | null | undefined) => (v === null || v === undefined ? 'no answer' : `${v}${props.unit}`) },
    legend: { show: props.series.length > 1, textStyle: { color: t.muted } },
    grid: { left: 8, right: 48, top: 36, bottom: 8, containLabel: true },
    xAxis: { type: 'value', axisLabel: { color: t.muted }, splitLine: { lineStyle: { color: t.grid } } },
    yAxis: { type: 'category', inverse: true, data: props.items.map((it) => it.name), axisLabel: { color: t.ink }, axisLine: { lineStyle: { color: t.grid } } },
    series: props.series.map((name, i) => ({ name, type: 'bar', cursor: 'pointer', barMaxWidth: 18, label: { show: true, position: 'right', color: t.ink, formatter: (p: { value: number | null }) => (p.value === null ? '' : `${p.value}${props.unit}`) }, data: props.items.map((it) => ({ value: it.values[i], href: it.href })) })),
  };
}

export interface GraphProps {
  nodes: { id: string; name: string; href: string; group: string }[];
  edges: { source: string; target: string; kind: string }[];
}

// At most this many names stay on a relation graph: the hubs (most edges, ties by id) keep theirs,
// every other name shows when its node is hovered or focused, and ECharts drops a kept name that
// would still overlap another (labelLayout.hideOverlap, applied once to the precomputed layout).
export const GRAPH_LABELS = 12;
// A name longer than this many pixels ends in an ellipsis; the tooltip and its page carry it whole.
export const GRAPH_LABEL_WIDTH = 150;
// The least space between two shown names; hideOverlap drops a name that would come closer.
export const GRAPH_LABEL_GAP = 6;

// A whole kind as one force-directed graph: a node per entity, coloured by its group and sized by
// its degree, an arrow per relation; dragging and zooming are on, and a click opens the page.
// The positions come from forceLayout (deterministic) and are stretched to the aspect of the plot
// area (the box less room for the names at the sides and the legend below), so the graph fills
// the box; ECharts then maps them with one scale for both axes (preserveAspect), which keeps each
// node round: fitted per axis, the nodes were drawn 1.8 times wider than tall on a desktop and
// half as wide as tall on a phone. The overlap rule sees the final picture.
export const GRAPH_MARGIN = { side: 0.14, top: 24, bottom: 48 };

export function graphOption(props: GraphProps, t: Theme, box?: { width: number; height: number }) {
  const groups = [...new Set(props.nodes.map((n) => n.group))].sort();
  const degree = new Map<string, number>();
  for (const e of props.edges) for (const v of [e.source, e.target]) degree.set(v, (degree.get(v) || 0) + 1);
  const deg = (id: string) => degree.get(id) || 0;
  const named = new Set([...props.nodes]
    .filter((n) => deg(n.id) > 0 || props.nodes.length <= GRAPH_LABELS)
    .sort((a, b) => deg(b.id) - deg(a.id) || a.id.localeCompare(b.id))
    .slice(0, GRAPH_LABELS)
    .map((n) => n.id));
  // The colour and the legend already say the group, so a name drops its `<group>.` prefix,
  // unless another node's name would then read the same.
  const cut = (n: GraphProps['nodes'][number]) => (n.name.startsWith(`${n.group}.`) ? n.name.slice(n.group.length + 1) : n.name);
  const uses = new Map<string, number>();
  for (const n of props.nodes) uses.set(cut(n), (uses.get(cut(n)) || 0) + 1);
  const short = (n: GraphProps['nodes'][number]) => (uses.get(cut(n)) === 1 ? cut(n) : n.name);
  const pos = fitAspect(forceLayout(props.nodes.map((n) => n.id), props.edges), box);
  return {
    tooltip: { formatter: (p: Tip) => (p.dataType === 'edge' ? `${p.data.source} → ${p.data.target}: ${p.data.value}` : `${p.data.name}: open its page`) },
    legend: { data: groups, bottom: 0, textStyle: { color: t.muted } },
    series: [{
      type: 'graph', layout: 'none', roam: true, draggable: true, cursor: 'pointer', preserveAspect: true,
      left: `${GRAPH_MARGIN.side * 100}%`, right: `${GRAPH_MARGIN.side * 100}%`, top: GRAPH_MARGIN.top, bottom: GRAPH_MARGIN.bottom,
      categories: groups.map((g, i) => ({ name: g, itemStyle: { color: t.palette[i % t.palette.length] } })),
      data: props.nodes.map((n) => ({
        id: n.id, name: n.name, href: n.href, category: groups.indexOf(n.group),
        x: pos.get(n.id)!.x, y: pos.get(n.id)!.y,
        symbolSize: 10 + 4 * Math.sqrt(deg(n.id)),
        label: { show: named.has(n.id), formatter: short(n), color: t.ink, fontSize: 11, width: GRAPH_LABEL_WIDTH, overflow: 'truncate', minMargin: GRAPH_LABEL_GAP },
      })),
      links: props.edges.map((e) => ({ source: e.source, target: e.target, value: e.kind, lineStyle: { color: t.muted, opacity: 0.6, curveness: 0.1 } })),
      edgeSymbol: ['none', 'arrow'], edgeSymbolSize: 6,
      emphasis: { focus: 'adjacency', label: { show: true } }, labelLayout: { hideOverlap: true },
    }],
  };
}

// Stretch a layout so its bounding box has the aspect of the graph's plot area in `box`; without
// a box (or a degenerate layout) the positions are kept as they are.
export function fitAspect(pos: Map<string, { x: number; y: number }>, box?: { width: number; height: number }) {
  const pts = [...pos.values()];
  const w = box ? box.width * (1 - 2 * GRAPH_MARGIN.side) : 0;
  const h = box ? box.height - GRAPH_MARGIN.top - GRAPH_MARGIN.bottom : 0;
  const spanX = Math.max(...pts.map((p) => p.x)) - Math.min(...pts.map((p) => p.x));
  const spanY = Math.max(...pts.map((p) => p.y)) - Math.min(...pts.map((p) => p.y));
  if (!(w > 0 && h > 0 && spanX > 0 && spanY > 0)) return pos;
  const k = (w / h) / (spanX / spanY);
  return new Map([...pos].map(([id, p]) => [id, { x: p.x * k, y: p.y }]));
}
