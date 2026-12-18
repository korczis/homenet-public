#!/usr/bin/env node
// Where every node of a GraphSpec (src/lib/graph-spec.mjs) stands, computed by ELK at build time,
// so the browser downloads no layout engine: the positions ship with the page. One layout per
// arrangement and box shape:
//
//   tree  wide    layered, left to right from the root, nodes as cards
//   rings wide    radial around the root over a spanning tree of every link, flattened to the
//                 shape of a page's box, compact nodes
//   force wide    stress majorization over every shaping link (the "physics" of the Network
//                 lab), compact nodes
//   all   narrow  rows under each other, so a 390 px phone shows every name unscaled: by
//                 distance from the root (tree, rings) or as the force put them
//
// A part of the graph the root does not reach (the machines only the tailnet joins) is laid out
// on its own, from its best-connected node, and set under the main part. Overlay edges and the
// edges a spanning tree leaves out are drawn straight between centres; laid-out edges follow
// ELK's route. Usage: node scripts/elk-layout.mjs < spec.json > layouts.json
import ELK from 'elkjs/lib/elk.bundled.js';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { grid, ICON, levels, phone, SIZE } from '../src/lib/graph-preset.mjs';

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

const OPTIONS = {
  wide: { 'elk.algorithm': 'layered', 'elk.direction': 'RIGHT', 'elk.spacing.nodeNode': '16', 'elk.layered.spacing.nodeNodeBetweenLayers': '56', 'elk.edgeRouting': 'ORTHOGONAL', 'elk.layered.mergeEdges': 'true' },
  rings: { 'elk.algorithm': 'radial', 'elk.spacing.nodeNode': '12' },
  force: { 'elk.algorithm': 'stress', 'elk.stress.desiredEdgeLength': '110', 'elk.spacing.nodeNode': '24' },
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
async function arrange(elk, spec, parts, { options, size, across, withEdges, shaped = (p) => p }) {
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
    offset += (across ? p.width : p.height) + GAP;
    width = across ? offset - GAP : Math.max(width, p.width);
    height = across ? Math.max(height, p.height) : offset - GAP;
  }
  const shape = size === SIZE.card ? 'card' : 'compact';
  // a card takes ELK's route; a compact node is a round icon, so its edges join icon centres
  const anchor = (n) => (shape === 'card' ? centre(n) : [n.x + n.w / 2, n.y + ICON]);
  for (const e of spec.edges) {
    if (shape === 'compact' || !all.edges[e.id]) all.edges[e.id] = [anchor(all.nodes[e.source]), anchor(all.nodes[e.target])];
  }
  return { width, height, shape, nodes: all.nodes, edges: all.edges };
}

// Every arrangement of a spec: { tree, rings, force }, each { wide, narrow }.
export async function layout(spec) {
  const elk = new ELK();
  // best-connected first: a part the root does not reach starts at its hub
  const ids = [...spec.nodes].sort((a, b) => b.size - a.size || a.id.localeCompare(b.id)).map((n) => n.id);
  const root = spec.layout.root;
  const shaping = spec.edges.filter((e) => !e.overlay);
  const treeParts = spanning(ids, shaping, root);
  // a tree keeps every shaping edge of its part (ELK layers them); rings keep the spanning tree
  const shapingOf = (part) => shaping.filter((e) => part.nodes.includes(e.source)).map((e) => {
    const [a, b] = part.nodes.indexOf(e.source) <= part.nodes.indexOf(e.target) ? [e.source, e.target] : [e.target, e.source];
    return { ...e, from: a, to: b };
  });
  const ringParts = spanning(ids, spec.edges, root);
  const rings = await arrange(elk, spec, ringParts, { options: OPTIONS.rings, size: SIZE.compact, across: true, withEdges: (p) => p.tree, shaped: flattened });
  const force = await arrange(elk, spec, treeParts, { options: OPTIONS.force, size: SIZE.compact, across: true, withEdges: shapingOf });
  return {
    tree: {
      wide: await arrange(elk, spec, treeParts, { options: OPTIONS.wide, size: SIZE.card, across: false, withEdges: shapingOf }),
      narrow: phone(spec, levels(ids, shaping, root), ROWS),
    },
    rings: { wide: rings, narrow: phone(spec, levels(ids, spec.edges, root), ROWS) },
    force: { wide: force, narrow: phone(spec, grid(force.nodes), ROWS) },
  };
}

// The command: a spec on stdin, its layouts on stdout.
export async function main(input, write) {
  write(JSON.stringify(await layout(JSON.parse(input))));
}

/* c8 ignore next 6 -- CLI entry; src/lib/graph-layout.mjs runs it in a child process and the tests run main() */
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let input = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (c) => { input += c; });
  process.stdin.on('end', () => main(input, (s) => process.stdout.write(s)));
}
