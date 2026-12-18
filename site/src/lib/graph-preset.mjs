// An arrangement (the positions a GraphSpec is drawn at) from centres a view already computed:
// the rings of the Ecosystem page (ringLayout) and the layers of the monitoring pipeline
// (layered). Pure, so the browser and the build share it. The centres are scaled so that no two
// node boxes overlap and no more; every edge runs straight between the borders of its ends, so
// an arrow at its end is never hidden under a node. Positions from ELK (scripts/elk-layout.mjs)
// have the same shape, so a renderer draws either. A phone gets rows, top to bottom (`phone`).

// The boxes a node is drawn in: a card (icon, name, role), a compact round icon with its name,
// or the same on a phone, where a longer name takes more lines of LINE each.
export const SIZE = { card: [188, 56], compact: [92, 56], phone: [96, 58] };
export const LINE = 16;
// Where an edge meets a compact node: the centre of its round icon, and its radius.
export const ICON = 18;
const RADIUS = 20;
const GAP = 16;
const PAD = 8;

// The point where a line from `c` towards `p` leaves the box of `n`.
export function border(n, shape, p) {
  const c = shape === 'card' ? [n.x + n.w / 2, n.y + n.h / 2] : [n.x + n.w / 2, n.y + ICON];
  const [dx, dy] = [p[0] - c[0], p[1] - c[1]];
  const len = Math.hypot(dx, dy) || 1;
  const t = shape === 'card' ? Math.min(n.w / 2 / Math.abs(dx || 1e-9), n.h / 2 / Math.abs(dy || 1e-9)) : RADIUS / len;
  return [c[0] + dx * Math.min(t, 1), c[1] + dy * Math.min(t, 1)];
}

// The smallest scale at which no two boxes of size [w, h] centred at `centres` overlap, and
// side by side they keep `gap` between them (room for the label of the edge that joins them).
export function spread(centres, [w, h], gap = GAP) {
  const ps = Object.values(centres);
  let s = 0;
  ps.forEach((a, i) => ps.slice(i + 1).forEach((b) => {
    const need = Math.min((w + gap) / (Math.abs(a.x - b.x) || 1e-9), (h + GAP) / (Math.abs(a.y - b.y) || 1e-9));
    s = Math.max(s, need);
  }));
  return s || 1;
}

// The arrangement of `spec` with its nodes centred at `centres` ({ id: { x, y } }).
export function preset(spec, centres, shape = 'card', gap = GAP) {
  const [w, h] = SIZE[shape];
  const s = spread(centres, [w, h], gap);
  const xs = Object.values(centres).map((c) => c.x);
  const ys = Object.values(centres).map((c) => c.y);
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
  const nodes = Object.fromEntries(spec.nodes.map((n) => {
    const c = centres[n.id];
    return [n.id, { x: Math.round((c.x - x0) * s + PAD), y: Math.round((c.y - y0) * s + PAD), w, h }];
  }));
  const mid = (n) => [n.x + n.w / 2, shape === 'card' ? n.y + n.h / 2 : n.y + ICON];
  const edges = Object.fromEntries(spec.edges.map((e) => {
    const [a, b] = [nodes[e.source], nodes[e.target]];
    return [e.id, [border(a, shape, mid(b)), border(b, shape, mid(a))].map((p) => p.map((v) => Math.round(v * 10) / 10))];
  }));
  return {
    width: Math.round((Math.max(...xs) - x0) * s + w + 2 * PAD),
    height: Math.round((Math.max(...ys) - y0) * s + h + 2 * PAD),
    shape, nodes, edges,
  };
}

// Three nodes side by side fill a 390 px phone with their names unscaled.
const PER_ROW = 3;
const BESIDE = 4;

// Breadth-first from `root`: the ids at each distance, nearest first. A part the root does not
// reach follows under it, from the first of its `ids`.
export function levels(ids, edges, root) {
  const adj = new Map(ids.map((id) => [id, []]));
  for (const e of edges) { adj.get(e.source).push(e.target); adj.get(e.target).push(e.source); }
  const seen = new Set();
  const out = [];
  for (const start of [root, ...ids]) {
    if (seen.has(start) || !adj.has(start)) continue;
    seen.add(start);
    for (let level = [start]; level.length;) {
      out.push(level);
      level = level.flatMap((id) => adj.get(id)).filter((id) => !seen.has(id) && seen.add(id));
    }
  }
  return out;
}

// Centres that run left to right, turned to run top to bottom: what followed to the right stands
// below, and what stood under another stands beside it.
export const downward = (centres) => Object.fromEntries(Object.entries(centres).map(([id, c]) => [id, { x: c.y, y: c.x }]));

// The layers of an arrangement that runs left to right, each from its top to its bottom.
export function columns(centres) {
  const by = new Map();
  for (const [id, c] of Object.entries(centres)) by.set(c.x, [...(by.get(c.x) || []), id]);
  return [...by].sort(([a], [b]) => a - b).map(([, ids]) => ids.sort((a, b) => centres[a].y - centres[b].y));
}

// Free positions as rows: the nodes from top to bottom, each row from left to right.
export function grid(centres) {
  const ids = Object.keys(centres).sort((a, b) => centres[a].y - centres[b].y);
  return split(ids).map((row) => row.sort((a, b) => centres[a].x - centres[b].x));
}

// A level in as few rows as it needs, as even as they can be (four are two and two).
function split(ids) {
  const n = Math.ceil(ids.length / PER_ROW);
  return Array.from({ length: n }, (_, i) => ids.slice(Math.round((i * ids.length) / n), Math.round(((i + 1) * ids.length) / n)));
}

// The lines a name takes under an icon on a phone: it breaks after a hyphen or at a space, as
// the browser breaks it, and inside a word longer than a line.
const CHARS = 12;
export function linesOf(name) {
  let lines = 1;
  let used = 0;
  for (const word of name.split(/(?<=-)|\s/)) {
    if (used && used + word.length > CHARS) { lines += 1; used = 0; }
    lines += Math.ceil(word.length / CHARS) - 1;
    used += word.length;
  }
  return lines;
}

const over = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

// What a node draws on a phone: its round icon, and its name under it. Beside the icon its box is
// empty, and a label of an edge may stand there.
export const drawn = (n) => [
  { x: n.x + n.w / 2 - RADIUS, y: n.y, w: 2 * RADIUS, h: 2 * RADIUS },
  { x: n.x, y: n.y + 2 * RADIUS, w: n.w, h: n.h - 2 * RADIUS },
];

// Where each label shown between round icons stands: on its edge, as near the middle as it can
// without covering a node or a label already placed, or beside an edge too short for it. The box is the 12 px text with its halo, whose
// baseline the renderer draws 4 px above the spot. `shown` is the edges that carry a label now,
// so a label never gives way to one nobody sees.
const BY = 6;
const TRIES = Array.from({ length: 19 }, (_, i) => 0.5 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.05);
export function labelSpots(shown, { nodes, edges }) {
  const taken = Object.values(nodes).flatMap(drawn);
  return Object.fromEntries(shown.map(({ id, label }) => {
    const [[x1, y1], [x2, y2]] = edges[id];
    const w = label.length * 6.5 + 8;
    const boxAt = ([x, y]) => ({ x: x - w / 2, y: y - 17, w, h: 18 });
    const on = TRIES.map((t) => [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t]);
    const beside = [BY, BY + RADIUS].flatMap((d) => [w / 2 + d, -w / 2 - d]);
    const at = [0, ...beside].flatMap((dx) => on.map(([x, y]) => [x + dx, y]));
    const spot = at.find((p) => !taken.some((n) => over(boxAt(p), n))) || at[0];
    taken.push(boxAt(spot));
    return [id, spot];
  }));
}

// How tall each node is under an icon, with all the lines of its name.
const heights = (spec) => Object.fromEntries(spec.nodes.map((n) => [n.id, SIZE.phone[1] + LINE * (linesOf(n.label) - 1)]));

// Where a line from the icon of `n` towards `p` leaves what the node draws: its round icon, or its
// name when the line runs through it, so an arrow never ends under a name.
export function rim(n, p) {
  const c = [n.x + n.w / 2, n.y + ICON];
  const [dx, dy] = [p[0] - c[0], p[1] - c[1]];
  const len = Math.hypot(dx, dy) || 1;
  // along the line, where it is beside the name and where it is level with it
  const across = n.w / 2 / Math.abs(dx || 1e-9);
  const [from, to] = [n.y + 2 * RADIUS - c[1], n.y + n.h - c[1]].map((d) => d / (dy || 1e-9));
  const t = dy > 0 && from < across ? Math.min(to, across) : RADIUS / len;
  return [c[0] + dx * Math.min(t, 1), c[1] + dy * Math.min(t, 1)];
}

// A wide arrangement with every name whole: the first of `ranks` in the middle, the second around
// it, and the rest as a frame around both, at most COLUMNS wide, each at the side `centres` (a ring
// layout) put it. Nodes are the phone's, so nothing has to shrink to fit: 31 nodes on one circle
// need a circle so large that no name on it can be read.
const COLUMNS = 9;
const CELL = SIZE.phone[0] + 8;
export function framed(spec, centres, ranks) {
  const [[hub], next = [], ...more] = ranks;
  const [inner, outer] = more.length ? [next, more.flat()] : [[], next];
  const [w, tall, n] = [SIZE.phone[0], heights(spec), outer.length];
  const angle = (id) => Math.atan2(centres[id].y - centres[hub].y, centres[id].x - centres[hub].x);
  const cols = Math.max(1, Math.min(COLUMNS, Math.round(n * 0.3)));
  const side = Math.max(0, Math.ceil((n - 2 * cols) / 2));
  const below = Math.max(0, n - cols - 2 * side);
  const most = Math.max(...Object.values(tall));
  const row = (count, at) => Array.from({ length: count }, (_, i) => at(i, count));
  // the places of the frame, clockwise from its top left, as [x, y] from -1 to 1
  const slots = [
    ...row(Math.min(n, cols), (i, k) => ({ x: (2 * i + 1) / k - 1, y: -1 })),
    ...row(side, (i, k) => ({ x: 1, y: (2 * i + 1) / k - 1, row: i })),
    ...row(below, (i, k) => ({ x: 1 - (2 * i + 1) / k, y: 1 })),
    ...row(side, (i, k) => ({ x: -1, y: 1 - (2 * i + 1) / k, row: k - 1 - i })),
  ];
  // the nodes in the same order, turned until each stands nearest to where its ring had it
  const byAngle = [...outer].sort((a, b) => angle(a) - angle(b));
  const off = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const turned = byAngle.map((_, k) => [...byAngle.slice(k), ...byAngle.slice(0, k)]);
  const cost = (ids) => ids.reduce((sum, id, i) => sum + off(angle(id), Math.atan2(slots[i].y, slots[i].x)), 0);
  const ids = turned.sort((a, b) => cost(a) - cost(b))[0] || [];

  // the middle: wide enough for the inner ring, whose nodes keep their angles
  const rowHeight = row(side, (i) => Math.max(...ids.filter((_, k) => slots[k].row === i).map((id) => tall[id])) + GAP / 2);
  const stacked = rowHeight.reduce((a, b) => a + b, 0);
  const round = { [hub]: { x: 0, y: 0 }, ...Object.fromEntries(inner.map((id) => [id, { x: Math.cos(angle(id)) * cols * CELL * 0.27, y: Math.sin(angle(id)) * Math.max(stacked, most) * 0.3 }])) };
  const s = inner.length ? Math.max(1, spread(round, [w, most])) : 1;
  const reach = (axis) => s * Math.max(...Object.values(round).map((c) => Math.abs(c[axis])));
  const middle = { w: 2 * reach('x') + w + 2 * GAP, h: Math.max(stacked, 2 * reach('y') + most + 2 * GAP) };
  const width = Math.max(cols * CELL, middle.w + (side ? 2 * CELL : 0));
  const top = Math.max(0, ...ids.filter((_, i) => slots[i].y === -1).map((id) => tall[id]));
  const centre = { x: PAD + width / 2, y: PAD + top + GAP / 2 + middle.h / 2 };
  const spare = side ? (middle.h - stacked) / side : 0;
  const nodes = Object.fromEntries([
    ...Object.entries(round).map(([id, c]) => [id, { x: centre.x + c.x * s - w / 2, y: centre.y + c.y * s - tall[id] / 2 }]),
    ...ids.map((id, i) => {
      const { x, y, row: r } = slots[i];
      if (r === undefined) return [id, { x: centre.x + (x * width) / 2 - w / 2, y: y < 0 ? PAD : centre.y + middle.h / 2 + GAP / 2 }];
      const above = rowHeight.slice(0, r).reduce((a, b) => a + b + spare, 0);
      return [id, { x: centre.x + x * (width / 2 - CELL / 2) - w / 2, y: centre.y - middle.h / 2 + above + spare / 2 }];
    }),
  ].map(([id, p]) => [id, { x: Math.round(p.x), y: Math.round(p.y), w, h: tall[id] }]));
  const icon = (b) => [b.x + w / 2, b.y + ICON];
  const edges = Object.fromEntries(spec.edges.map((e) => {
    const [a, b] = [nodes[e.source], nodes[e.target]];
    return [e.id, [rim(a, icon(b)), rim(b, icon(a))].map((p) => p.map((v) => Math.round(v * 10) / 10))];
  }));
  return { width: Math.round(width + 2 * PAD), height: Math.max(...Object.values(nodes).map((b) => b.y + b.h)) + PAD, shape: 'phone', nodes, edges };
}

// The arrangement for a phone: the levels as rows under each other, each centred, `gap` apart,
// a node as tall as its name. An edge leaves a node under its name and enters the next at the
// top of its icon; in a row it runs from icon to icon.
export function phone(spec, ranks, gap = GAP) {
  const w = SIZE.phone[0];
  const width = PER_ROW * w + (PER_ROW - 1) * BESIDE + 2 * PAD;
  const tall = heights(spec);
  const nodes = {};
  let y = PAD;
  for (const ids of ranks.flatMap(split)) {
    ids.forEach((id, i) => {
      nodes[id] = { x: Math.round(width / 2 + (i - ids.length / 2) * (w + BESIDE) + BESIDE / 2), y, w, h: tall[id] };
    });
    y += Math.max(...ids.map((id) => tall[id])) + gap;
  }
  const join = (a, b) => {
    const [ax, bx] = [a.x + w / 2, b.x + w / 2];
    const side = Math.sign(bx - ax) * RADIUS;
    if (a.y === b.y) return [[ax + side, a.y + ICON], [bx - side, b.y + ICON]];
    return a.y < b.y ? [[ax, a.y + a.h], [bx, b.y]] : [[ax, a.y], [bx, b.y + b.h]];
  };
  const edges = Object.fromEntries(spec.edges.map((e) => [e.id, join(nodes[e.source], nodes[e.target])]));
  return { width, height: y - gap + PAD, shape: 'phone', nodes, edges };
}

// A spec with one arrangement, `preset`: cards (or `wide`, an arrangement of its own) in a wide
// box, `gap` apart, and on a phone the rows `ranks` (`rowGap` apart).
/** @type {(spec: any, centres: any, ranks: any, how?: { wide?: object, gap?: number, rowGap?: number }) => any} */
export const withPreset = (spec, centres, ranks, { wide, gap = GAP, rowGap = GAP } = {}) => ({
  ...spec, layout: { ...spec.layout, kind: 'preset' },
  layouts: { preset: { wide: wide ?? preset(spec, centres, 'card', gap), narrow: phone(spec, ranks, rowGap) } },
});
