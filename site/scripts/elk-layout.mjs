// Where every node of a GraphSpec (src/lib/graph-spec.mjs) stands, computed by ELK at build time,
// so the browser downloads no layout engine: the positions ship with the page. One layout per
// arrangement and box shape:
//
//   tree  wide    layered, left to right from the root, nodes as cards
//   rings wide    radial around the root over a spanning tree of every link, flattened to the
//                 shape of a page's box, compact nodes
//   force wide    stress majorization over every shaping link (the "physics" of the Network
//                 lab), compact nodes
//   tree  mid     layered from the top down, round icons, for a box in which the cards could not
//                 be read (a laptop's column); narrow, the same for a 390 px phone: in both the
//                 edges run at right angles round the nodes
//   flow          the same for the relations of a kind, wide and, where that is too wide, mid
//   preset        the same for the monitoring pipeline, with a place for each label: cards, and
//                 round icons on a phone
//   rings, force  narrow, rows under each other, so a phone shows every name unscaled: by distance
//                 from the root, or as the force put them
//
// A part of the graph the root does not reach (the machines only the tailnet joins) is laid out
// on its own, from its best-connected node. Laid-out edges follow ELK's route; the overlay of a tree
// takes one of its own round the nodes (round-nodes.mjs), and in rings and physics every edge is
// straight. A page asks for its layouts through src/lib/graph-layout.mjs.
import ELK from 'elkjs/lib/elk.bundled.js';
import { round } from './round-nodes.mjs';
import { boxes, grid, ICON, LABEL, labelWidth, levels, MIDDLE, phone, rim, SIZE } from '../src/lib/graph-preset.mjs';

export { SIZE };
const GAP = 48;
// Between the rows of a phone: room for the label of a link on the lit route.
const ROWS = 24;

const centre = (n) => [n.x + n.w / 2, n.y + n.h / 2];

// Breadth-first from the root over `edges`: the parts the graph falls into, each with its nodes
// in visiting order and the edges of a spanning tree, oriented away from where it started. A
// part the root does not reach starts at the first of `ids` it holds (callers order them).
export function spanning(ids, edges, root) {
  const adj = new Map(ids.map((id) => [id, []]));
  for (const e of edges) { adj.get(e.source).push([e.target, e]); adj.get(e.target).push([e.source, e]); }
  const seen = new Set();
  const parts = [];
  for (const start of [root, ...ids]) {
    if (seen.has(start) || !adj.has(start)) continue;
    const part = { nodes: [start], tree: [] };
    seen.add(start);
    for (let i = 0; i < part.nodes.length; i += 1) {
      for (const [m, e] of adj.get(part.nodes[i])) {
        if (seen.has(m)) continue;
        seen.add(m);
        part.nodes.push(m);
        part.tree.push({ ...e, from: part.nodes[i], to: m });
      }
    }
    parts.push(part);
  }
  return parts;
}

// ELK on one part; returns its nodes ({x, y, w, h}) and the routes of its edges, at the origin.
async function place(elk, part, edges, options, [w, h]) {
  const g = await elk.layout({
    id: 'part', layoutOptions: options,
    children: part.nodes.map((id) => ({ id, width: w, height: h })),
    edges: edges.map((e, i) => ({ id: `e${i}`, sources: [e.from], targets: [e.to] })),
  });
  const nodes = Object.fromEntries(g.children.map((c) => [c.id, { x: c.x, y: c.y, w, h }]));
  const routes = {};
  g.edges.forEach((e, i) => {
    const s = e.sections?.[0];
    if (s) routes[edges[i].id] = [s.startPoint, ...(s.bendPoints || []), s.endPoint].map((p) => [p.x, p.y]);
  });
  return { nodes, routes, width: g.width, height: g.height };
}

// Between two layers of cards the longest label of a link has room.
const OPTIONS = {
  wide: { 'elk.algorithm': 'layered', 'elk.direction': 'RIGHT', 'elk.spacing.nodeNode': '16', 'elk.layered.spacing.nodeNodeBetweenLayers': '60', 'elk.edgeRouting': 'ORTHOGONAL', 'elk.layered.mergeEdges': 'true' },
  rings: { 'elk.algorithm': 'radial', 'elk.spacing.nodeNode': '12', 'elk.radial.compactor': 'RADIAL_COMPACTION' },
  force: { 'elk.algorithm': 'stress', 'elk.stress.desiredEdgeLength': '110', 'elk.spacing.nodeNode': '24', 'elk.padding': '[top=0,left=0,bottom=0,right=0]' },
};

// Rings take as much height as width, and a page's box is wider than tall: they are flattened until
// the closest two nodes over each other are SPACING apart, so the names are drawn larger. Nodes that
// stand beside each other never limit it.
const SPACING = 12;
export function flattened({ nodes, width, height, ...rest }) {
  const all = Object.values(nodes);
  let k = 0;
  all.forEach((a, i) => all.slice(i + 1).forEach((b) => {
    if (Math.abs(a.x - b.x) < a.w + SPACING) k = Math.max(k, (a.h + SPACING) / Math.abs(a.y - b.y));
  }));
  const s = Math.min(1, k || 1);
  const at = Object.fromEntries(Object.entries(nodes).map(([id, n]) => [id, { ...n, y: n.y * s }]));
  return { ...rest, nodes: at, width, height: height - Math.max(...all.map((n) => n.y)) * (1 - s) };
}

// One arrangement: lay out every part, set the parts beside or under each other, then route
// every edge (ELK's route where it has one, else straight between centres).
async function arrange(elk, spec, parts, { options, size, across, withEdges, gap = GAP, shaped = (p) => p }) {
  const all = { nodes: {}, edges: {} };
  let offset = 0;
  let width = 0;
  let height = 0;
  for (const part of parts) {
    const ids = new Set(part.nodes);
    const own = withEdges(part).filter((e) => ids.has(e.from) && ids.has(e.to));
    const p = shaped(await place(elk, part, own, options, size));
    const [dx, dy] = across ? [offset, 0] : [0, offset];
    for (const [id, n] of Object.entries(p.nodes)) all.nodes[id] = { ...n, x: n.x + dx, y: n.y + dy };
    for (const [id, r] of Object.entries(p.routes)) all.edges[id] = r.map(([x, y]) => [x + dx, y + dy]);
    offset += (across ? p.width : p.height) + gap;
    width = across ? offset - gap : Math.max(width, p.width);
    height = across ? Math.max(height, p.height) : offset - gap;
  }
  const shape = size === SIZE.card ? 'card' : 'compact';
  // a card takes ELK's route; a compact node is a round icon, so its edges join icon centres
  const anchor = (n) => (shape === 'card' ? centre(n) : [n.x + n.w / 2, n.y + ICON]);
  for (const e of spec.edges) {
    if (shape === 'compact' || !all.edges[e.id]) all.edges[e.id] = [anchor(all.nodes[e.source]), anchor(all.nodes[e.target])];
  }
  return { width, height, shape, nodes: all.nodes, edges: all.edges };
}

// From the top down, as right-angled lines round the nodes. The links into one node share a port, and
// so a line; the links out of one each have their own, or share one too where that cannot be misread
// (`trunk`: a tree, whose lines meet only at the node they all come from). Each part of the graph is
// laid out alone, in layers of at most each of `bounds` nodes (none: as many as a layer has), and the
// parts are packed side by side within `within`, so the names are shown unscaled: of those shapes the
// lowest drawing is taken.
const DOWN = {
  'elk.algorithm': 'layered', 'elk.direction': 'DOWN', 'elk.edgeRouting': 'ORTHOGONAL', 'elk.padding': '[top=0,left=0,bottom=0,right=0]',
  'elk.layered.nodePlacement.strategy': 'SIMPLE', 'elk.spacing.nodeNode': '6', 'elk.spacing.edgeEdge': '5', 'elk.spacing.edgeNode': '5',
  'elk.layered.spacing.nodeNodeBetweenLayers': '20', 'elk.layered.spacing.edgeNodeBetweenLayers': '8', 'elk.layered.spacing.edgeEdgeBetweenLayers': '6',
};
const bounded = (bound) => bound && {
  'elk.layered.layering.strategy': 'MIN_WIDTH', 'elk.layered.layering.minWidth.upperLayerEstimationScalingFactor': '1', 'elk.layered.layering.minWidth.upperBoundOnWidth': String(bound),
};
const ON_LINE = { 'elk.edgeLabels.inline': 'true', 'elk.edgeLabels.placement': 'CENTER' };
const FLOW = { bounds: [2, 3, 4], within: 1040, size: (spec) => boxes(spec, 188) };
// the room in a 390 px phone's box, within the edge its arrangements keep; a step of the tree, and the gap between its
// parts, leave room for a label on a lit link
const PHONE = { within: 296, pad: 8 };
const TREE = { ...PHONE, gap: 34, bounds: [2, 3, 4, 0], size: (spec) => boxes(spec, 146, 84), trunk: true, options: { 'elk.layered.spacing.nodeNodeBetweenLayers': '34' } };
// the pipeline: every link says what it carries, on its line, and the layers stand no further apart
// than the labels between them ask for
const LABELLED = { 'elk.spacing.edgeEdge': '6', 'elk.spacing.edgeNode': '6', 'elk.spacing.edgeLabel': '3', 'elk.spacing.labelLabel': '3', 'elk.layered.spacing.nodeNodeBetweenLayers': '16' };
const STEPS = {
  wide: { bounds: [0], within: Infinity, size: (spec) => Object.fromEntries(spec.nodes.map((n) => [n.id, { w: SIZE.card[0], h: SIZE.card[1] }])), shape: 'card', options: { ...LABELLED, 'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX' } },
  narrow: { ...PHONE, bounds: [0, 4, 3, 2], size: (spec) => boxes(spec, 146, 72), options: LABELLED },
};
async function routed(elk, part, edges, size, bound, { trunk, options }) {
  const leaves = (e) => `out ${trunk ? e.source : e.id}`;
  const g = await elk.layout({
    id: 'part', layoutOptions: { ...DOWN, ...options, ...bounded(bound) },
    children: part.nodes.map((id) => ({
      id, width: size[id].w, height: size[id].h, layoutOptions: { 'elk.portConstraints': 'FIXED_SIDE' },
      ports: [{ id: `in ${id}`, layoutOptions: { 'elk.port.side': 'NORTH' } }, ...[...new Set(edges.filter((e) => e.source === id).map(leaves))].map((p) => ({ id: p, layoutOptions: { 'elk.port.side': 'SOUTH' } }))],
    })),
    edges: edges.map((e) => ({
      id: e.id, sources: [leaves(e)], targets: [`in ${e.target}`],
      labels: e.always ? [{ text: e.label, width: labelWidth(e.label), height: LABEL.h, layoutOptions: ON_LINE }] : [],
    })),
  });
  return {
    w: g.width, h: g.height,
    nodes: Object.fromEntries(g.children.map((c) => [c.id, { x: c.x, y: c.y, w: c.width, h: c.height }])),
    edges: Object.fromEntries(g.edges.map(({ id, sections: [s] }) => [id, [s.startPoint, ...(s.bendPoints || []), s.endPoint].map((p) => [p.x, p.y])])),
    spots: Object.fromEntries(g.edges.flatMap(({ id, labels: [l] }) => (l ? [[id, [l.x + l.width / 2, l.y + LABEL.above]]] : []))),
  };
}

// Boxes set one by one within `width`, each in the one of its shapes ({ w, h }) and at the free place
// where it ends highest, then leftmost.
export function packed(parts, width, gap = GAP / 2) {
  const set = [];
  for (const shapes of parts) {
    const free = ({ x, y, w, h }) => (x === 0 || x + w <= width) && set.every((b) => x + w + gap <= b.x || b.x + b.w + gap <= x || y + h + gap <= b.y || b.y + b.h + gap <= y);
    const xs = [0, ...set.map((b) => b.x + b.w + gap)];
    const ys = [0, ...set.map((b) => b.y + b.h + gap)].sort((a, b) => a - b);
    const places = shapes.flatMap((shape) => ys.flatMap((y) => xs.map((x) => ({ ...shape, x, y }))));
    set.push(places.filter(free).sort((a, b) => a.y + a.h - b.y - b.h || a.x - b.x)[0]);
  }
  return set;
}

// One routed arrangement of `spec`: its `parts` ({ nodes, edges }), the largest first.
async function down(elk, spec, parts, { bounds, within, size: sizeOf, shape = 'phone', pad = 0, gap, ...how }) {
  const size = sizeOf(spec);
  const shapes = await Promise.all(parts.map((part) => Promise.all(bounds.map((b) => routed(elk, part, part.edges, size, b, how)))));
  // the two largest parts decide the shape of the whole: each of their shapes is tried
  const ways = bounds.flatMap((_, i) => bounds.map((__, j) => {
    const at = packed(shapes.map((of, k) => (k < 2 ? [of[k ? j : i]] : of)), within, gap).map((b) => ({ ...b, x: b.x + pad, y: b.y + pad }));
    const reach = (axis, side) => Math.max(...at.map((b) => b[axis] + b[side])) + pad;
    return { at, width: reach('x', 'w'), height: reach('y', 'h') };
  }));
  const { at, width, height } = ways.sort((a, b) => Math.max(a.width - within - 2 * pad, 0) - Math.max(b.width - within - 2 * pad, 0) || a.height - b.height)[0];
  const moved = (key, by) => Object.fromEntries(at.flatMap((p) => Object.entries(p[key]).map(([id, v]) => [id, by(v, p)])));
  const shift = ([px, py], { x, y }) => [px + x, py + y];
  const nodes = moved('nodes', (n, { x, y }) => ({ ...n, x: n.x + x, y: n.y + y }));
  const routes = moved('edges', (points, p) => points.map((q) => shift(q, p)));
  const icon = (n) => [n.x + n.w / 2, n.y + ICON];
  return {
    width, height, shape, nodes, spots: moved('spots', shift),
    // an edge no part laid out runs straight until rounded()
    edges: Object.fromEntries(spec.edges.map((e) => {
      const [a, b] = [nodes[e.source], nodes[e.target]];
      const own = parts.some((p) => p.edges.some((x) => x.id === e.id && x.source !== e.source));
      return [e.id, routes[e.id] ? (own ? [...routes[e.id]].reverse() : routes[e.id]) : [rim(a, icon(b)), rim(b, icon(a))]];
    })),
  };
}

// ELK that answers a question it was asked before from memory: the arrangements of one graph try the
// same parts in the same shapes, which was half of all its work.
function remembering(elk) {
  const asked = new Map();
  return {
    layout: (graph) => {
      const key = JSON.stringify(graph);
      if (!asked.has(key)) asked.set(key, elk.layout(graph));
      return asked.get(key);
    },
  };
}

// Every arrangement of a spec: { tree, rings, force }, each { wide, narrow } and the tree a `mid`; or the
// one it asks for: { flow } ({ wide, mid }; a phone shows one node at a time, graph-preset.mjs
// around()) or { preset } ({ wide, narrow }).
export async function layout(spec) {
  const elk = remembering(new ELK());
  const largest = (parts) => parts.sort((a, b) => b.nodes.length - a.nodes.length);
  if (spec.layout.kind === 'flow' || spec.layout.kind === 'preset') {
    const parts = largest(spanning(spec.nodes.map((n) => n.id), spec.edges).map(({ nodes }) => ({ nodes, edges: spec.edges.filter((e) => nodes.includes(e.source)) })));
    if (spec.layout.kind === 'preset') return { preset: { wide: await down(elk, spec, parts, STEPS.wide), narrow: await down(elk, spec, parts, STEPS.narrow) } };
    const wide = await down(elk, spec, parts, FLOW);
    return { flow: { wide, ...(wide.width > MIDDLE ? { mid: await down(elk, spec, parts, { ...FLOW, within: MIDDLE }) } : {}) } };
  }
  // best-connected first: a part the root does not reach starts at its hub
  const ids = [...spec.nodes].sort((a, b) => b.size - a.size || a.id.localeCompare(b.id)).map((n) => n.id);
  const root = spec.layout.root;
  const shaping = spec.edges.filter((e) => !e.overlay);
  const treeParts = spanning(ids, shaping, root);
  // a tree keeps every shaping edge of its part (ELK layers them), away from its root; rings keep the
  // spanning tree
  const shapingOf = (part) => shaping.filter((e) => part.nodes.includes(e.source)).map((e) => {
    const [a, b] = part.nodes.indexOf(e.source) <= part.nodes.indexOf(e.target) ? [e.source, e.target] : [e.target, e.source];
    return { ...e, from: a, to: b };
  });
  const branches = largest(treeParts.map((part) => ({ nodes: part.nodes, edges: shapingOf(part).map((e) => ({ ...e, source: e.from, target: e.to })) })));
  const ringParts = spanning(ids, spec.edges, root);
  const rings = await arrange(elk, spec, ringParts, { options: OPTIONS.rings, size: SIZE.compact, across: true, withEdges: (p) => p.tree, shaped: flattened });
  const force = await arrange(elk, spec, treeParts, { options: OPTIONS.force, size: SIZE.compact, across: true, gap: GAP / 2, withEdges: (p) => shaping.filter((e) => p.nodes.includes(e.source)).map((e) => ({ ...e, from: e.source, to: e.target })) });
  return {
    tree: {
      wide: rounded(spec, await arrange(elk, spec, treeParts, { options: OPTIONS.wide, size: SIZE.card, across: false, withEdges: shapingOf }), 8),
      mid: rounded(spec, await down(elk, spec, branches, { ...TREE, within: MIDDLE, pad: 0 }), 3),
      narrow: rounded(spec, await down(elk, spec, branches, TREE), 3),
    },
    rings: { wide: rings, narrow: phone(spec, levels(ids, spec.edges, root), ROWS) },
    force: { wide: force, narrow: phone(spec, grid(force.nodes), ROWS) },
  };
}

// The links a layout leaves out (the overlay), round its nodes too: one by one, each keeping off the
// lines drawn before it.
function rounded(spec, at, side) {
  const edges = { ...at.edges };
  const drawn = spec.edges.filter((e) => !e.overlay).map((e) => ({ e, line: edges[e.id] }));
  for (const e of spec.edges.filter((x) => x.overlay)) {
    const other = drawn.filter(({ e: x }) => !x.overlay || ![x.source, x.target].some((n) => n === e.source || n === e.target));
    edges[e.id] = round(at.nodes, at.shape, [e.source, e.target], other.map((x) => x.line), side) ?? edges[e.id];
    drawn.push({ e, line: edges[e.id] });
  }
  return { ...at, edges };
}
