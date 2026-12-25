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

// The stretch of a routed line that is its own: the longest piece no other of `others` runs along.
// Lines that leave or enter a node together share their first or last steps, so a label or a click in
// the middle of the whole line could mean any of them. The whole line when it has no such piece.
const STEP = 3;
export function ownOf(points, others) {
  const at = points.slice(1).flatMap(([x2, y2], i) => {
    const [x1, y1] = points[i];
    const n = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / STEP));
    return Array.from({ length: n }, (_, k) => [x1 + ((x2 - x1) * (k + 0.5)) / n, y1 + ((y2 - y1) * (k + 0.5)) / n]);
  });
  const runs = [[]];
  for (const p of at) {
    if (others.some((o) => distanceTo(o, p) < STEP)) runs.push([]);
    else runs.at(-1).push(p);
  }
  const own = runs.sort((a, b) => b.length - a.length)[0];
  return own.length > 1 ? own : at.length > 1 ? at : points;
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

// A colour (#rrggbb) faded to `share` of itself over `ground`, as an opaque colour: faded lines that
// run over each other stay as faint as one, where see-through ones would add up to a dark line.
export function faded(colour, ground, share) {
  const part = (hex, i) => parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16);
  return `#${[0, 1, 2].map((i) => Math.round(part(colour, i) * share + part(ground, i) * (1 - share)).toString(16).padStart(2, '0')).join('')}`;
}

// The arrangement a box of `width` by `height` shows. Below NARROW it is a phone's. Otherwise it is
// the wide one wherever its names are drawn at READ px or more, and else the middle one, where a
// layout has one. `rows` is a box as tall as its drawing, so only its width decides.
export const READ = 12;
export const NARROW = 680;
export const MARGIN = {
  // a wide one keeps its left margin for the zoom buttons, so they never cover a node; a narrow one
  // has none until the reader moved the view
  wide: { left: 56, top: 16, right: 16, bottom: 16 },
  narrow: { left: 8, top: 8, right: 8, bottom: 8 },
};
// the size a name is drawn at unscaled, in each shape of a node (the classes of GraphNode.client.tsx)
export const NAME_PX = { card: 14, compact: 14, phone: 13 };
// the narrowest box in which a wide arrangement's names are readable
export const readableFrom = ({ width, shape }) => Math.ceil((width * READ) / NAME_PX[shape]) + MARGIN.wide.left + MARGIN.wide.right;
// The height of a box as tall as its drawing, for CSS to decide in a container of any width: the wide
// arrangement's from the width its names are readable at, the middle one's below it. A drawing wider
// than its box is shown smaller, and its box is as much lower.
const ROOM = 36;
/** @type {(at: { wide: any, mid?: any }) => string} */
export function ownHeight({ wide, mid }) {
  const sides = MARGIN.wide.left + MARGIN.wide.right;
  const tall = (a) => `min(${Math.ceil(a.height)}px, (100cqw - ${sides}px) * ${(a.height / a.width).toFixed(4)}) + ${ROOM}px`;
  if (!mid) return `calc(${tall(wide)})`;
  const from = readableFrom(wide) - 0.5;
  return `calc(clamp(0px, (100cqw - ${from}px) * 9999, ${tall(wide)}) + clamp(0px, (${from}px - 100cqw) * 9999, ${tall(mid)}))`;
}
/** @type {(at: { wide: any, mid?: any }, width: number, height: number, rows?: boolean) => 'wide' | 'mid' | 'narrow'} */
export function variantOf({ wide, mid }, width, height, rows = false) {
  if (width < NARROW) return 'narrow';
  const tall = (wide.height * READ) / NAME_PX[wide.shape] + MARGIN.wide.top + MARGIN.wide.bottom;
  return mid && (width < readableFrom(wide) || (!rows && height < tall)) ? 'mid' : 'wide';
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
