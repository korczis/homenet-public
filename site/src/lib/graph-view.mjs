// The geometry a graph renderer needs, without the renderer: how a drawing fits its box, where
// the middle of an edge is, which edge a click means, and an edge's bend points as the weights
// and distances Cytoscape.js draws segments from. Pure, so the unit tests run every line.

// The distance from point `p` to the step from `a` to `b`.
function toStep([px, py], [ax, ay], [bx, by]) {
  const [dx, dy] = [bx - ax, by - ay];
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}

// The distance from point `p` to a polyline.
export const distanceTo = (points, p) => Math.min(...points.slice(1).map((b, i) => toStep(p, points[i], b)));

// The edge a click at `p` means: the nearest of those whose line passes within their reach (in
// screen pixels, so it grows as the drawing shrinks by `zoom`). A quiet edge (`under`) is meant
// only where no other is, so a click where they cross reaches the link the reader sees.
export const REACH = { over: 8, under: 3 };
export function hitEdge(edges, p, zoom) {
  const near = edges.map((e) => ({ id: e.id, under: e.under, far: distanceTo(e.points, p) * zoom }))
    .filter((e) => e.far <= (e.under ? REACH.under : REACH.over))
    .sort((a, b) => Number(a.under) - Number(b.under) || a.far - b.far);
  return near.length ? near[0].id : null;
}

// The point halfway along a polyline: where its label stands and where a test clicks it.
export function midOf(points) {
  const steps = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]));
  const half = steps.reduce((sum, len) => sum + len, 0) / 2;
  let before = 0;
  // the step that reaches half the length; a line of no length has its middle at its start
  const i = Math.max(0, steps.findIndex((len) => { before += len; return before >= half; }));
  const back = steps[i] ? (before - half) / steps[i] : 0;
  const [p, q] = [points[i], points[i + 1]];
  return [q[0] - (q[0] - p[0]) * back, q[1] - (q[1] - p[1]) * back];
}

// The bend points of a route as Cytoscape's segment weights (how far along the straight line
// between its two ends) and distances (how far beside it).
export function segments(points) {
  const [[sx, sy], [tx, ty]] = [points[0], points[points.length - 1]];
  const [dx, dy] = [tx - sx, ty - sy];
  const len2 = dx * dx + dy * dy || 1;
  const bends = points.slice(1, -1);
  return {
    weights: bends.map(([x, y]) => ((x - sx) * dx + (y - sy) * dy) / len2),
    distances: bends.map(([x, y]) => ((y - sy) * dx - (x - sx) * dy) / Math.sqrt(len2)),
  };
}

// The zoom and the pan that show every node box centred in a box of `width` by `height`, inside
// its margins. `most` keeps a small graph from being blown up, `least` a large one readable.
export function fitted(nodes, { width, height }, { left, right, top, bottom }, { least, most }) {
  const boxes = Object.values(nodes);
  const [x1, y1] = [Math.min(...boxes.map((b) => b.x)), Math.min(...boxes.map((b) => b.y))];
  const [x2, y2] = [Math.max(...boxes.map((b) => b.x + b.w)), Math.max(...boxes.map((b) => b.y + b.h))];
  const [w, h] = [width - left - right, height - top - bottom];
  const zoom = Math.max(least, Math.min(most, w / (x2 - x1), h / (y2 - y1)));
  return { zoom, pan: { x: left + (w - (x2 - x1) * zoom) / 2 - x1 * zoom, y: top + (h - (y2 - y1) * zoom) / 2 - y1 * zoom } };
}
