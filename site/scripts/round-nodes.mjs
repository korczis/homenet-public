// A right-angled line from one node of a finished drawing to another, round every node between them,
// for the links a layout leaves out: the tailnet links of machines that also have a cable
// (scripts/elk-layout.mjs). Dijkstra over the crossings of the lanes beside the nodes: a shorter line
// is better, one with fewer bends better still, and one along a line already drawn is the last
// resort, unless that line starts at the same node.
import { enters, ICON, RADIUS } from '../src/lib/graph-preset.mjs';

const BEND = 40;
const ALONG = 4;
// how far from a node its lanes run, for a layout whose nodes stand `2 * side` apart
const lanes = (side) => [side, 2 * side, 3 * side];

// Where a line may leave a node, and which way: the middle of each side of a card; from a round icon
// up, to either side, or down under its name.
const ports = (n, shape) => {
  const [x, y] = [n.x + n.w / 2, shape === 'card' ? n.y + n.h / 2 : n.y + ICON];
  const half = shape === 'card' ? n.w / 2 : RADIUS;
  return [[[x, n.y], [0, -1]], [[x, n.y + n.h], [0, 1]], [[x - half, y], [-1, 0]], [[x + half, y], [1, 0]]];
};

// How much of the step from `p` to `q` lies on the lines `drawn` (each a list of points).
function shared([px, py], [qx, qy], drawn) {
  const k = px === qx ? 1 : 0;
  const [at, from, to] = k ? [px, Math.min(py, qy), Math.max(py, qy)] : [py, Math.min(px, qx), Math.max(px, qx)];
  return drawn.reduce((sum, line) => sum + line.slice(1).reduce((s, b, i) => {
    const a = line[i];
    if (Math.abs(a[1 - k] - b[1 - k]) > 0.5 || Math.abs(a[1 - k] - at) > 2) return s;
    return s + Math.max(0, Math.min(to, Math.max(a[k], b[k])) - Math.max(from, Math.min(a[k], b[k])));
  }, 0), 0);
}

export function round(nodes, shape, [source, target], drawn, side) {
  const all = Object.values(nodes);
  const [a, b] = [nodes[source], nodes[target]];
  // a line keeps `side` away from every node, its own ends included: it meets them at a port
  const near = all.map((n) => ({ x: n.x - side, y: n.y - side, w: n.w + 2 * side, h: n.h + 2 * side }));
  const blocked = (p, q) => near.some((n) => enters(p, q, n));
  // a port counts when the first step out of its node, past its own box, is free
  const open = (n) => ports(n, shape).map(([p, [dx, dy]]) => {
    const out = [dx ? (dx < 0 ? n.x - side : n.x + n.w + side) : p[0], dy ? (dy < 0 ? n.y - side : n.y + n.h + side) : p[1]];
    return { p, out, dir: dx ? 0 : 1 };
  }).filter(({ out }) => !blocked(out, out));
  const [starts, goals] = [open(a), open(b)];
  const axis = (k, size) => [...new Set([
    ...all.flatMap((n) => lanes(side).flatMap((d) => [n[k] - d, n[k] + n[size] + d])),
    ...[...starts, ...goals].map(({ out }) => out[k === 'x' ? 0 : 1]),
  ])].sort((m, n) => m - n);
  const [xs, ys] = [axis('x', 'w'), axis('y', 'h')];
  const key = (i, j, dir) => (i * ys.length + j) * 2 + dir;
  const place = ([x, y]) => [xs.indexOf(x), ys.indexOf(y)];
  const best = new Map();
  // the states to visit, by their cost in whole pixels
  const queue = [];
  const visit = (cost, i, j, dir, from) => {
    const k = key(i, j, dir);
    if (best.has(k) && best.get(k).cost <= cost) return;
    best.set(k, { cost, i, j, dir, from });
    (queue[Math.round(cost)] ||= []).push(k);
  };
  starts.forEach((s) => visit(0, ...place(s.out), s.dir, null));
  const ends = new Map(goals.map((g) => [key(...place(g.out), g.dir), g]));
  for (let cost = 0; cost < queue.length; cost += 1) {
    for (const k of queue[cost] || []) {
      const at = best.get(k);
      if (ends.has(k)) {
        const points = [ends.get(k).p];
        let first = at;
        for (let s = at; s; s = s.from) { points.push([xs[s.i], ys[s.j]]); first = s; }
        points.push(starts.find(({ out, dir }) => dir === first.dir && out[0] === xs[first.i] && out[1] === ys[first.j]).p);
        return corners(points.reverse());
      }
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const [i, j, dir] = [at.i + di, at.j + dj, di ? 0 : 1];
        if (i < 0 || j < 0 || i >= xs.length || j >= ys.length) continue;
        const [p, q] = [[xs[at.i], ys[at.j]], [xs[i], ys[j]]];
        if (blocked(p, q)) continue;
        visit(at.cost + Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + (dir === at.dir ? 0 : BEND) + ALONG * shared(p, q, drawn), i, j, dir, at);
      }
    }
  }
  return null;
}

// A line without the points it runs straight through.
const corners = (points) => points.filter((p, i) => !i || i === points.length - 1
  || !((points[i - 1][0] === p[0] && p[0] === points[i + 1][0]) || (points[i - 1][1] === p[1] && p[1] === points[i + 1][1])));
