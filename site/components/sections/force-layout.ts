// A deterministic force-directed layout for the relation graphs (Fruchterman and Reingold, 1991):
// nodes repel, edges pull, gravity keeps loose nodes near the centre, and the step cools
// to zero. It starts from a sunflower spiral in node order, so the same graph always gets the
// same picture; ECharts then fits the positions to its box (layout 'none'), which its own force
// layout does not, and its label overlap rule sees the final positions.
export interface Point { x: number; y: number }

// The pull towards the centre. At 0.1 the loose nodes drifted far out, so fitting the box squeezed
// the clusters: 52 node pairs of the rules graph sat closer than 14 px on a desktop box. At 0.6
// none of the three relation graphs has a pair that close (measured on the site's data).
export const GRAVITY = 0.6;

export function forceLayout(ids: string[], edges: { source: string; target: string }[], iterations = 300): Map<string, Point> {
  const n = ids.length;
  const at = new Map(ids.map((id, i) => [id, i]));
  const x = ids.map((_, i) => Math.sqrt(i + 0.5) * Math.cos(i * 2.39996));
  const y = ids.map((_, i) => Math.sqrt(i + 0.5) * Math.sin(i * 2.39996));
  const links: [number, number][] = [];
  for (const e of edges) {
    const a = at.get(e.source);
    const b = at.get(e.target);
    if (a !== undefined && b !== undefined && a !== b) links.push([a, b]);
  }
  const k = 1; // the ideal edge length, in the spiral's units
  for (let it = 0; it < iterations; it++) {
    const step = 0.5 * (1 - it / iterations);
    const dx = new Array<number>(n).fill(0);
    const dy = new Array<number>(n).fill(0);
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const ux = x[i] - x[j];
        const uy = y[i] - y[j];
        const f = (k * k) / Math.max(ux * ux + uy * uy, 1e-4); // repulsion k^2 / d along u / d
        dx[i] += ux * f; dy[i] += uy * f; dx[j] -= ux * f; dy[j] -= uy * f;
      }
    }
    for (const [a, b] of links) {
      const ux = x[a] - x[b];
      const uy = y[a] - y[b];
      const f = Math.sqrt(ux * ux + uy * uy) / k; // attraction d^2 / k along u / d
      dx[a] -= ux * f; dy[a] -= uy * f; dx[b] += ux * f; dy[b] += uy * f;
    }
    for (let i = 0; i < n; i++) {
      dx[i] -= GRAVITY * x[i]; // gravity towards the centre
      dy[i] -= GRAVITY * y[i];
      const len = Math.sqrt(dx[i] * dx[i] + dy[i] * dy[i]);
      const scale = Math.min(len, step) / (len + 1e-12); // never move further than the step
      x[i] += dx[i] * scale;
      y[i] += dy[i] * scale;
    }
  }
  return new Map(ids.map((id, i) => [id, { x: x[i], y: y[i] }]));
}
