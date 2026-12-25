// The geometry of a drawn graph (src/lib/graph-view.mjs): the fit, an edge's middle, the edge a
// click means, and bend points as Cytoscape segments.
import { describe, expect, it } from 'vitest';
import { distanceTo, faded, fitted, hitEdge, MARGIN, midOf, NARROW, ownHeight, ownOf, REACH, readableFrom, segments, variantOf } from '../../src/lib/graph-view.mjs';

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

describe('the arrangement a box shows', () => {
  const [wide, mid] = [{ width: 944, height: 500, shape: 'card' }, { width: 640, height: 400, shape: 'phone' }];

  it('is a phone\'s below NARROW, the middle one where the names of the wide one would be under 12 px, else the wide one', () => {
    expect(readableFrom(wide)).toBe(Math.ceil((944 * 12) / 14) + 72);
    const at = (w, h, rows) => variantOf({ wide, mid }, w, h, rows);
    expect([at(NARROW - 1, 900), at(NARROW, 900), at(readableFrom(wide) - 1, 900), at(readableFrom(wide), 900)]).toEqual(['narrow', 'mid', 'mid', 'wide']);
    // a box too low for it, unless the box grows with its drawing
    expect([at(1104, 400), at(1104, 400, true)]).toEqual(['mid', 'wide']);
    expect(variantOf({ wide }, NARROW, 100)).toBe('wide');
  });

  it('makes a box as tall as the drawing its width shows, and as much lower as the drawing is smaller', () => {
    const wide = { width: 1204, height: 640, shape: 'card' };
    const mid = { width: 477, height: 426, shape: 'phone' };
    // the CSS as a browser counts it, in a container of `w` px
    const px = (css, w) => {
      const js = css.replace(/100cqw/g, String(w)).replace(/px/g, '').replace(/calc\(/g, '(');
      return Function('clamp', 'min', `return ${js}`)((lo, x, hi) => Math.max(lo, Math.min(x, hi)), Math.min);
    };
    const from = readableFrom(wide);
    const box = (w) => px(ownHeight({ wide, mid }), w);
    expect(box(from - 1)).toBe(426 + 36);
    expect(box(2000)).toBe(640 + 36);
    for (const w of [from, from + 40, 1276]) {
      const room = box(w) - MARGIN.wide.top - MARGIN.wide.bottom;
      const { zoom } = fitted({ all: { x: 0, y: 0, w: wide.width, h: wide.height } }, { width: w, height: box(w) }, MARGIN.wide, { least: 0, most: 1 });
      expect(zoom).toBeCloseTo(Math.min(1, (w - 72) / wide.width), 3);
      expect(room - wide.height * zoom).toBeLessThan(6);
    }
    expect(px(ownHeight({ wide: mid }), 600)).toBe(426 + 36);
  });
});

describe('a faded colour', () => {
  it('is opaque and lies between the colour and the ground', () => {
    expect(faded('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(faded('#0a1420', '#0a1420', 0.15)).toBe('#0a1420');
    expect([faded('#6b7280', '#1f2937', 1), faded('#6b7280', '#1f2937', 0)]).toEqual(['#6b7280', '#1f2937']);
  });
});

describe('an edge', () => {
  it('has a stretch of its own where no other runs along it, or is all of it', () => {
    const line = [[0, 0], [0, 30], [90, 30]];
    const own = ownOf(line, [[[0, 0], [0, 60]]]);
    expect(own.every(([x, y]) => x > 0 && y === 30)).toBe(true);
    expect(own.length).toBeGreaterThan(20);
    expect(ownOf(line, [])).toHaveLength(40);
    expect(ownOf(line, [line])).toHaveLength(40);
    expect(ownOf([[0, 0], [0, 1]], [])).toEqual([[0, 0], [0, 1]]);
  });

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
