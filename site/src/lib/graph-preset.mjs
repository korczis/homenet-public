// The arrangements (the positions a GraphSpec is drawn at) that need no layout engine: the frame of
// the Ecosystem page, the neighbourhood of an entity, and the rows of a phone. Pure, so the browser
// and the build share them. Positions from ELK (scripts/elk-layout.mjs) have the same shape, so a
// renderer draws either. Every edge ends at what its node draws, so an arrow is never hidden under it.
import { midOf, ownOf } from './graph-view.mjs';

// The boxes a node is drawn in: a card (icon, name, role), a compact round icon with its name,
// or the same on a phone, where a longer name takes more lines of LINE each.
export const SIZE = { card: [188, 56], compact: [92, 56], phone: [96, 58] };
export const LINE = 16;
// Where an edge meets a compact node: the centre of its round icon, and its radius.
export const ICON = 18;
export const RADIUS = 20;
const GAP = 16;
const PAD = 8;

// The smallest scale at which two boxes of size [w, h] centred at `centres` are GAP apart.
export function spread(centres, [w, h]) {
  const ps = Object.values(centres);
  let s = 0;
  ps.forEach((a, i) => ps.slice(i + 1).forEach((b) => {
    const need = Math.min((w + GAP) / (Math.abs(a.x - b.x) || 1e-9), (h + GAP) / (Math.abs(a.y - b.y) || 1e-9));
    s = Math.max(s, need);
  }));
  return s || 1;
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

// Free positions as rows: the nodes from top to bottom, each row from left to right.
export function grid(centres) {
  const ids = Object.keys(centres).sort((a, b) => centres[a].y - centres[b].y);
  return split(ids).map((row) => row.sort((a, b) => centres[a].x - centres[b].x));
}

// A level in as few rows as it needs, as even as they can be (four are two and two): `fits` says
// whether a row has room for its nodes.
function split(ids, fits = (row) => row.length <= PER_ROW) {
  for (let n = 1; ids.length; n += 1) {
    const rows = Array.from({ length: n }, (_, i) => ids.slice(Math.round((i * ids.length) / n), Math.round(((i + 1) * ids.length) / n)));
    if (n >= ids.length || rows.every(fits)) return rows;
  }
  return [];
}

// How wide a letter of a name is, in em: the advances of the site's font (Inter, weight 500), as a
// browser measured them, each group rounded up. A letter not listed is as wide as a W. The build
// needs them to know how many lines a name takes; SPARE is for a browser that rounds each letter.
const FONT = 13;
const SPARE = 1.03;
const EM = new Map(Object.entries({
  0.27: ' Iijl', 0.32: "!,.:;'", 0.35: '`t|', 0.39: '()/[\\]fr', 0.44: '1{}', 0.48: '-_^"', 0.54: '*?s', 0.58: '7LavxzkcyJ', 0.6: 'eF5Ehnou',
  0.63: '2bdgpq3689', 0.67: '#PZ$&0RST+<=>~4B', 0.74: 'KAVCDHUXY', 0.77: 'GNOQ', 0.83: 'w', 0.91: 'Mm…',
}).flatMap(([em, letters]) => [...letters].map((c) => [c, Number(em)])));
export const textWidth = (text) => [...text].reduce((sum, c) => sum + (EM.get(c) ?? 1), 0) * FONT * SPARE;

// The parts of a name between which a line may break: after a hyphen, a dot or a slash, or at a
// space, never inside a word. A part wider than `w` ends in an ellipsis; the tooltip and the text
// version have the whole name.
export function partsOf(name, w) {
  return name.split(/(?<=[-./])|(?<=\s)/).map((part) => {
    if (textWidth(part.trimEnd()) <= w) return part;
    let short = part.trimEnd();
    while (textWidth(`${short}…`) > w) short = short.slice(0, -1);
    return `${short}…${part.slice(part.trimEnd().length)}`;
  });
}

// The lines a name takes in a box of width `w`.
export function linesOf(name, w = SIZE.phone[0]) {
  let lines = 1;
  let line = '';
  for (const part of partsOf(name, w)) {
    // a space at the end of a line takes no room
    if (line && textWidth(line + part.trimEnd()) > w) { lines += 1; line = ''; }
    line += part;
  }
  return lines;
}

// The box of each node under an icon: as wide as the longest part of its name asks for, from `least`
// to `most`, and as tall as the lines of the name.
export const boxes = (spec, most = SIZE.phone[0], least = SIZE.phone[0]) => Object.fromEntries(spec.nodes.map((n) => {
  const longest = Math.max(...n.label.split(/(?<=[-./])|\s/).map(textWidth));
  const w = Math.min(most, Math.max(least, Math.ceil(longest)));
  return [n.id, { w, h: SIZE.phone[1] + LINE * (linesOf(n.label, w) - 1) }];
}));

const over = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

// What a node draws: a card fills its box; else its round icon, and its name under it. Beside the icon
// the box is empty, and a label of an edge may stand there.
export const drawn = (n, shape) => (shape === 'card' ? [n] : [
  { x: n.x + n.w / 2 - RADIUS, y: n.y, w: 2 * RADIUS, h: 2 * RADIUS },
  { x: n.x, y: n.y + 2 * RADIUS, w: n.w, h: n.h - 2 * RADIUS },
]);

// Where each label shown stands: at the place the arrangement kept for it, else on its edge, as near
// the middle as it can without covering a node or a label already placed, or beside an edge too short
// for it. The middle of a bent line is that of the stretch it shares with no other, so a label says
// which line it means. The box is the 12 px text with its halo, whose baseline the renderer draws 4 px
// above the spot. `shown` is the edges that carry a label now, so a label never gives way to one
// nobody sees.
const BY = 6;
export const LABEL = { h: 18, above: 17 };
export const labelWidth = (label) => label.length * 6.5 + 8;
const TRIES = Array.from({ length: 19 }, (_, i) => 0.5 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.05);
const ends = (points) => [points[0], points.at(-1)].map(String);
// the points of a bent line a label may stand on, from the middle of its own stretch outwards
function along(id, edges) {
  const near = new Set(ends(edges[id]));
  const own = ownOf(edges[id], Object.keys(edges).filter((o) => o !== id && ends(edges[o]).some((p) => near.has(p))).map((o) => edges[o]));
  const half = (own.length - 1) / 2;
  return own.map((p, i) => [Math.abs(i - half), p]).sort(([a], [b]) => a - b).map(([, p]) => p);
}
// The middle of a link that no other shares: where a reader who means it points.
export const middleOf = (id, edges) => (edges[id].length > 2 ? along(id, edges)[0] : midOf(edges[id]));
export function labelSpots(shown, { nodes, edges, shape, spots = {} }) {
  const boxAt = ([x, y], { label }) => ({ x: x - labelWidth(label) / 2, y: y - LABEL.above, w: labelWidth(label), h: LABEL.h });
  const taken = [...Object.values(nodes).flatMap((n) => drawn(n, shape)), ...shown.filter((e) => spots[e.id]).map((e) => boxAt(spots[e.id], e))];
  return Object.fromEntries(shown.map((e) => {
    if (spots[e.id]) return [e.id, spots[e.id]];
    const [[x1, y1], [x2, y2]] = edges[e.id];
    const bent = edges[e.id].length > 2;
    // on a bent line the box is centred on the line, or a little above or below it
    const on = bent ? along(e.id, edges).map(([x, y]) => [x, y + LABEL.above - LABEL.h / 2]) : TRIES.map((t) => [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t]);
    const beside = [BY, BY + RADIUS].flatMap((d) => [1, -1].map((side) => [side * (labelWidth(e.label) / 2 + d), 0]));
    const at = [[0, 0], ...(bent ? [[0, BY], [0, -BY]] : []), ...beside].flatMap(([dx, dy]) => on.map(([x, y]) => [x + dx, y + dy]));
    const spot = at.find((p) => !taken.some((n) => over(boxAt(p, e), n))) || at[0];
    taken.push(boxAt(spot, e));
    return [e.id, spot];
  }));
}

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
// How wide a frame is, and the widest it lets a name be: on a desktop, and in a box too narrow for that
// to be read (a laptop's column).
const FRAME = { columns: COLUMNS, most: SIZE.phone[0] + 8 };
export const TIGHT = { columns: 6, most: SIZE.phone[0] };
export function framed(spec, centres, ranks, { columns, most: wider } = FRAME) {
  const [[hub], next = [], ...more] = ranks;
  const [inner, outer] = more.length ? [next, more.flat()] : [[], next];
  const size = boxes(spec, wider);
  const tall = Object.fromEntries(Object.entries(size).map(([id, b]) => [id, b.h]));
  const [w, n] = [Math.max(...Object.values(size).map((b) => b.w)), outer.length];
  const cell = w + 8;
  const angle = (id) => Math.atan2(centres[id].y - centres[hub].y, centres[id].x - centres[hub].x);
  const cols = Math.max(1, Math.min(columns, Math.round(n * 0.3)));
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
  const round = { [hub]: { x: 0, y: 0 }, ...Object.fromEntries(inner.map((id) => [id, { x: Math.cos(angle(id)) * cols * cell * 0.27, y: Math.sin(angle(id)) * Math.max(stacked, most) * 0.3 }])) };
  const s = inner.length ? Math.max(1, spread(round, [w, most])) : 1;
  const reach = (axis) => s * Math.max(...Object.values(round).map((c) => Math.abs(c[axis])));
  const middle = { w: 2 * reach('x') + w + 2 * GAP, h: Math.max(stacked, 2 * reach('y') + most + 2 * GAP) };
  const width = Math.max(cols * cell, middle.w + (side ? 2 * cell : 0));
  const top = Math.max(0, ...ids.filter((_, i) => slots[i].y === -1).map((id) => tall[id]));
  const centre = { x: PAD + width / 2, y: PAD + top + GAP / 2 + middle.h / 2 };
  const spare = side ? (middle.h - stacked) / side : 0;
  const nodes = Object.fromEntries([
    ...Object.entries(round).map(([id, c]) => [id, { x: centre.x + c.x * s - w / 2, y: centre.y + c.y * s - tall[id] / 2 }]),
    ...ids.map((id, i) => {
      const { x, y, row: r } = slots[i];
      if (r === undefined) return [id, { x: centre.x + (x * width) / 2 - w / 2, y: y < 0 ? PAD : centre.y + middle.h / 2 + GAP / 2 }];
      const above = rowHeight.slice(0, r).reduce((a, b) => a + b + spare, 0);
      return [id, { x: centre.x + x * (width / 2 - cell / 2) - w / 2, y: centre.y - middle.h / 2 + above + spare / 2 }];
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
// a node as tall as its name, and a row of fewer where a name is wide. An edge leaves a node under
// its name and enters the next at the top of its icon; in a row it runs from icon to icon.
const PHONE = { room: PER_ROW * SIZE.phone[0] + (PER_ROW - 1) * BESIDE, beside: BESIDE, most: 146 };
const pitch = (size, ids, beside) => Math.max(...ids.map((id) => size[id].w)) + beside;
const roomy = (size, room, beside, most = Infinity) => (ids) => ids.length <= most && ids.length * pitch(size, ids, beside) - beside <= room;
export function phone(spec, ranks, gap = GAP) {
  const size = boxes(spec, PHONE.most);
  const width = PHONE.room + 2 * PAD;
  const nodes = {};
  let y = PAD;
  for (const ids of ranks.flatMap((rank) => split(rank, roomy(size, PHONE.room, BESIDE)))) {
    const step = pitch(size, ids, BESIDE);
    ids.forEach((id, i) => {
      nodes[id] = { x: Math.round(width / 2 + (i - (ids.length - 1) / 2) * step - size[id].w / 2), y, ...size[id] };
    });
    y += Math.max(...ids.map((id) => size[id].h)) + gap;
  }
  const join = (a, b) => {
    const [ax, bx] = [a.x + a.w / 2, b.x + b.w / 2];
    const side = Math.sign(bx - ax) * RADIUS;
    if (a.y === b.y) return [[ax + side, a.y + ICON], [bx - side, b.y + ICON]];
    return a.y < b.y ? [[ax, a.y + a.h], [bx, b.y]] : [[ax, a.y], [bx, b.y + b.h]];
  };
  const edges = Object.fromEntries(spec.edges.map((e) => [e.id, join(nodes[e.source], nodes[e.target])]));
  return { width, height: y - gap + PAD, shape: 'phone', nodes, edges };
}

// Rows under each other in a wide box, each centred on the same middle and its nodes spread evenly:
// a row of few stands wider apart than a full one, at most `room` wide. An edge runs straight between
// what its ends draw.
const FAR = 300;
export function wideRows(spec, rows, gap, size = boxes(spec), room = COLUMNS * CELL) {
  const cell = (ids) => Math.max(pitch(size, ids, 8), Math.min(FAR, room / ids.length));
  const left = (ids) => (cell(ids) * (ids.length - 1)) / 2 + Math.max(...ids.map((id) => size[id].w)) / 2;
  const reach = Math.max(...rows.map(left));
  const nodes = {};
  let y = PAD;
  for (const ids of rows) {
    ids.forEach((id, i) => {
      nodes[id] = { x: Math.round(PAD + reach + (i - (ids.length - 1) / 2) * cell(ids) - size[id].w / 2), y, ...size[id] };
    });
    y += Math.max(...ids.map((id) => size[id].h)) + gap;
  }
  const icon = (b) => [b.x + b.w / 2, b.y + ICON];
  const edges = Object.fromEntries(spec.edges.map((e) => {
    const [a, b] = [nodes[e.source], nodes[e.target]];
    return [e.id, [rim(a, icon(b)), rim(b, icon(a))].map((p) => p.map((v) => Math.round(v * 10) / 10))];
  }));
  return { width: Math.round(2 * reach + 2 * PAD), height: y - gap + PAD, shape: 'phone', nodes, edges };
}

// Whether the step from `p` to `q` enters the box, a pixel inside its border.
export function enters([x1, y1], [x2, y2], b) {
  let [from, to] = [0, 1];
  for (const [at, d, low, high] of [[x1, x2 - x1, b.x + 1, b.x + b.w - 1], [y1, y2 - y1, b.y + 1, b.y + b.h - 1]]) {
    if (!d && (at <= low || at >= high)) return false;
    if (d) {
      const [s, t] = [(low - at) / d, (high - at) / d];
      [from, to] = [Math.max(from, Math.min(s, t)), Math.min(to, Math.max(s, t))];
    }
  }
  return from < to;
}

// The links drawn through the icon or the name of a node that is not their end, as [edge, node].
// A reader cannot follow such a line: it may as well end there.
export const through = (spec, { nodes, edges, shape }) => spec.edges.flatMap((e) => Object.keys(nodes)
  .filter((id) => id !== e.source && id !== e.target && drawn(nodes[id], shape).some((b) => edges[e.id].slice(1).some((q, i) => enters(edges[e.id][i], q, b))))
  .map((id) => [e.id, id]));

// The neighbourhood of `hubs` as shelves: the hubs on top, and under them a shelf of rows for each
// kind of relation, which one line of its own serves. It leaves the hub at the side, runs down the
// edge of the drawing (the first hub's on the left, the second's on the right) and along the top of
// each row, with a branch down to each icon, where the label stands. So no line runs behind a node
// and none is shared by two kinds, however many neighbours there are. Neighbours that two kinds join
// to the hub have a shelf of their own, which the line of each serves.
const LANE = 4;
const BRANCH = { labelled: [40, 32], bare: [24, 14] };
// how far apart the lines of one shelf run, and their branches to one icon
const APART = 6;
export function shelves(spec, hubs, { room, beside, most }) {
  const size = boxes(spec, most);
  const other = (e, hub) => (e.source === hub ? e.target : e.source);
  const sides = hubs.map((hub) => {
    const own = spec.edges.filter((e) => [e.source, e.target].includes(hub) && !hubs.includes(other(e, hub)));
    const kinds = new Map();
    for (const e of own) {
      const key = `${e.kind} ${e.directed && e.target === hub}`;
      kinds.set(key, [...(kinds.get(key) || []), e]);
    }
    // the neighbours, by the kinds that join them to the hub: a shelf for each set of kinds
    const all = [...kinds.values()];
    const shelf = new Map();
    for (const id of new Set(own.map((e) => other(e, hub)))) {
      const lanes = all.flatMap((edges, lane) => (edges.some((e) => other(e, hub) === id) ? [lane] : []));
      shelf.set(String(lanes), { lanes, ids: [...(shelf.get(String(lanes))?.ids || []), id] });
    }
    return { hub, kinds: all, sets: [...shelf.values()].sort((a, b) => a.lanes[0] - b.lanes[0] || a.lanes.length - b.lanes.length) };
  });
  const margin = sides.map(({ kinds }) => (kinds.length ? kinds.length * LANE + LANE : 0));
  const inner = room - margin.reduce((a, b) => a + b, 0);
  const rows = sides.flatMap(({ kinds, sets }, side) => sets.flatMap(({ lanes, ids: all }) => {
    const edgeOf = lanes.map((lane) => [lane, new Map(kinds[lane].map((e) => [other(e, hubs[side]), e]))]);
    return split(all, roomy(size, inner, beside, COLUMNS)).map((ids) => ({ side, ids, edgeOf }));
  }));
  const used = Math.max(...[...hubs.map((h) => [h]), ...rows.map((r) => r.ids)].map((ids) => ids.length * pitch(size, ids, beside) - beside));
  const middle = PAD + margin[0] + used / 2;
  const width = PAD + margin.reduce((a, b) => a + b, 0) + used + PAD;
  const [nodes, edges, spots] = [{}, {}, {}];
  let y = PAD;
  hubs.forEach((id, i) => {
    if (i) y += STAR - GAP;
    nodes[id] = { x: Math.round(middle - size[id].w / 2), y, ...size[id] };
    y += size[id].h + (i < hubs.length - 1 ? GAP : 0);
  });
  for (const e of spec.edges.filter((x) => hubs.includes(x.source) && hubs.includes(x.target))) {
    const [a, b] = hubs.map((h) => nodes[h]);
    const down = [[middle, a.y + a.h], [middle, b.y]];
    edges[e.id] = e.source === hubs[0] ? down : down.reverse();
    spots[e.id] = [middle, (a.y + a.h + b.y) / 2 + 8];
  }
  for (const { side, ids, edgeOf } of rows) {
    const [gap, above] = edgeOf.some(([, of]) => ids.some((id) => of.get(id).always)) ? BRANCH.labelled : BRANCH.bare;
    const top = y + gap + (edgeOf.length - 1) * (gap === BRANCH.bare[0] ? APART : LABEL.h);
    const step = pitch(size, ids, beside);
    const { kinds, hub } = sides[side];
    ids.forEach((id, i) => { nodes[id] = { x: Math.round(middle + (i - (ids.length - 1) / 2) * step - size[id].w / 2), y: top, ...size[id] }; });
    edgeOf.forEach(([lane, of], k) => {
      // the first kind leaves lowest and runs nearest to the nodes, so no line of a hub crosses another
      const off = ((kinds.length - 1) / 2 - lane) * Math.min(LANE, (2 * ICON - 4) / kinds.length);
      const out = side ? 1 : -1;
      const start = [middle + out * Math.sqrt(RADIUS ** 2 - off ** 2), nodes[hub].y + ICON + off];
      const trunk = side ? width - PAD - margin[side] + LANE * (lane + 1) : PAD + margin[side] - LANE * (lane + 1);
      const along = top - above - k * (gap === BRANCH.bare[0] ? APART : LABEL.h);
      ids.forEach((id, i) => {
        // two lines to one icon stand beside each other
        const x = middle + (i - (ids.length - 1) / 2) * step + (k - (edgeOf.length - 1) / 2) * APART;
        const route = [start, [trunk, start[1]], [trunk, along], [x, along], [x, top]].map((p) => p.map((v) => Math.round(v * 10) / 10));
        const e = of.get(id);
        edges[e.id] = e.source === hub ? route : route.reverse();
        spots[e.id] = [x, top - 9 - k * LABEL.h];
      });
    });
    y = top + Math.max(...ids.map((id) => size[id].h));
  }
  return { width: Math.round(width), height: y + PAD, shape: 'phone', nodes, edges, spots };
}

// The neighbourhood of `hubs` (one node, or a link's two ends). Wide: the hubs in the middle row, the
// rest above and below them, and a single hub with a neighbour on either side, every link straight;
// shelves when a straight link would run through a node. The same again, narrower, where that is too
// wide for its names to be read in a laptop's column. On a phone one row of neighbours stands
// under its hub, and more are shelves. The gap holds a label.
const STAR = 52;
const WIDE = { room: 1024, row: COLUMNS * CELL, beside: 8, most: 188 };
// The widest drawing whose names a box that is no phone's shows at 12 px (graph-view.mjs NARROW).
export const MIDDLE = 658;
const MID = { room: MIDDLE - 2 * PAD, row: MIDDLE - 2 * PAD, beside: 8, most: 188 };
const NARROW = { ...PHONE, room: 320 };
const onPhone = (spec, hubs, rest) => (hubs.length === 1 && split(rest, roomy(boxes(spec, PHONE.most), PHONE.room, BESIDE)).length < 2
  ? phone(spec, [hubs, rest], STAR) : shelves(spec, hubs, NARROW));
export function star(spec, hubs) {
  const rest = spec.nodes.map((n) => n.id).filter((id) => !hubs.includes(id));
  const [right, left] = hubs.length === 1 ? rest : [];
  const sides = [right, left].filter(Boolean);
  const others = rest.slice(sides.length);
  const above = Math.ceil(others.length / 2);
  const size = boxes(spec, WIDE.most);
  const within = (how) => {
    const row = (ids) => split(ids, roomy(size, how.row, how.beside));
    const straight = wideRows(spec, [...row(others.slice(0, above)), [left, ...hubs, right].filter(Boolean), ...row(others.slice(above))], STAR, size, how.row);
    return through(spec, straight).length ? shelves(spec, hubs, how) : straight;
  };
  const wide = within(WIDE);
  return { wide, ...(wide.width > MIDDLE ? { mid: within(MID) } : {}), narrow: onPhone(spec, hubs, rest) };
}
export const withStar = (spec, hubs) => ({ ...spec, layouts: { star: star(spec, hubs) } });

// The links of one node, for a phone: the node, and under it every node it is linked to.
export function around(spec, id) {
  const edges = spec.edges.filter((e) => e.source === id || e.target === id);
  const near = new Set(edges.flatMap((e) => [e.source, e.target]).filter((x) => x !== id));
  return onPhone({ nodes: spec.nodes.filter((n) => n.id === id || near.has(n.id)), edges }, [id], [...near]);
}

// The neighbourhood of `hub` with more neighbours than a phone can show at once: there it has one node
// for each kind of relation, which says how many there are (`all <kind>`, no page of its own; nodes and links share one space of ids in Cytoscape), and
// with a `kind` open the neighbours it stands for. The wide arrangement stays as it is.
export function folded(spec, hub, kind) {
  const of = (k) => spec.edges.filter((e) => e.kind === k);
  const far = (e) => spec.nodes.find((n) => n.id === (e.source === hub ? e.target : e.source));
  const groups = spec.kinds.map((k) => ({ ...far(of(k.id)[0]), id: `all ${k.id}`, label: k.label, whole: undefined, href: undefined, sub: 'tap to show them' }));
  const links = spec.kinds.map((k) => ({ ...of(k.id)[0], id: `to all ${k.id}`, source: hub, target: `all ${k.id}`, always: false }));
  const edges = kind ? of(kind) : links;
  const nodes = [spec.nodes.find((n) => n.id === hub), ...(kind ? edges.map(far) : groups)];
  const { star: at } = spec.layouts;
  return { ...spec, nodes: [...spec.nodes, ...groups], edges: [...spec.edges, ...links], layouts: { star: { ...at, narrow: shelves({ nodes, edges }, [hub], NARROW) } } };
}
