// The geometry of a drawn graph (src/lib/graph-view.mjs): the fit, an edge's middle, the edge a
// click means, and bend points as Cytoscape segments.
import { describe, expect, it } from 'vitest';
import { distanceTo, fitted, hitEdge, midOf, REACH, segments } from '../../src/lib/graph-view.mjs';

const LIMITS = { least: 0.2, most: 1.25 };
const NONE = { left: 0, right: 0, top: 0, bottom: 0 };

describe('a drawing fitted to its box', () => {
  const nodes = { a: { x: 100, y: 50, w: 100, h: 50 }, b: { x: 400, y: 150, w: 100, h: 50 } };
  const edge = ({ zoom, pan }, x, y) => [x * zoom + pan.x, y * zoom + pan.y];

  it('shows every node inside the margins, centred', () => {
    const view = fitted(nodes, { width: 300, height: 300 }, { left: 56, right: 16, top: 16, bottom: 16 }, LIMITS);
    expect(view.zoom).toBeCloseTo(228 / 400);
    const [[x1, y1], [x2, y2]] = [edge(view, 100, 50), edge(view, 500, 200)];
    expect(x1).toBeCloseTo(56);
    expect(x2).toBeCloseTo(300 - 16);
    expect(y1 - 16).toBeCloseTo(300 - 16 - y2);
  });

  it('never blows a small graph up, nor shrinks a large one past reading', () => {
    expect(fitted(nodes, { width: 4000, height: 4000 }, NONE, LIMITS).zoom).toBe(1.25);
    expect(fitted(nodes, { width: 10, height: 10 }, NONE, LIMITS).zoom).toBe(0.2);
  });
});

describe('an edge', () => {
  it('has its middle halfway along its route, whatever the bends', () => {
    expect(midOf([[0, 0], [10, 0]])).toEqual([5, 0]);
    expect(midOf([[0, 0], [10, 0], [10, 30]])).toEqual([10, 10]);
    expect(midOf([[4, 4], [4, 4]])).toEqual([4, 4]);
  });

  it('is as far from a point as its nearest step', () => {
    const route = [[0, 0], [10, 0], [10, 10]];
    expect(distanceTo(route, [5, 3])).toBe(3);
    expect(distanceTo(route, [14, 5])).toBe(4);
    expect(distanceTo(route, [-3, -4])).toBe(5);
    expect(distanceTo([[1, 1], [1, 1]], [1, 3])).toBe(2);
  });

  it('gives its bends as weights and distances that lead back to the same points', () => {
    const route = [[10, 10], [10, 50], [90, 50], [90, 130]];
    const { weights, distances } = segments(route);
    const [[sx, sy], [tx, ty]] = [route[0], route[3]];
    const len = Math.hypot(tx - sx, ty - sy);
    const back = weights.map((w, i) => [sx + (tx - sx) * w - ((ty - sy) / len) * distances[i], sy + (ty - sy) * w + ((tx - sx) / len) * distances[i]]);
    back.forEach((p, i) => { expect(p[0]).toBeCloseTo(route[i + 1][0]); expect(p[1]).toBeCloseTo(route[i + 1][1]); });
    expect(segments([[0, 0], [0, 0]])).toEqual({ weights: [], distances: [] });
  });
});

describe('the edge a click means', () => {
  const trunk = { id: 'trunk', under: false, points: [[0, 0], [100, 0]] };
  const twin = { id: 'twin', under: false, points: [[0, 6], [100, 6]] };
  const quiet = { id: 'quiet', under: true, points: [[50, -50], [50, 50]] };

  it('is the nearest one within reach, and none beyond it', () => {
    expect(hitEdge([trunk, twin], [20, 1], 1)).toBe('trunk');
    expect(hitEdge([trunk, twin], [20, 5], 1)).toBe('twin');
    expect(hitEdge([trunk], [20, REACH.over + 1], 1)).toBeNull();
    expect(hitEdge([], [0, 0], 1)).toBeNull();
  });

  it('is never the quiet one where another crosses it', () => {
    expect(hitEdge([quiet, trunk], [50, 2], 1)).toBe('trunk');
    expect(hitEdge([quiet, trunk], [51, 30], 1)).toBe('quiet');
    expect(hitEdge([quiet], [50 + REACH.under + 1, 30], 1)).toBeNull();
  });

  it('reaches as far on the screen however small the drawing is', () => {
    expect(hitEdge([trunk], [20, 14], 0.5)).toBe('trunk');
    expect(hitEdge([trunk], [20, 14], 1)).toBeNull();
  });
});
