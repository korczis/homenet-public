// The edges of a graph as Cytoscape.js draws them: each along its route, between the points ELK (or
// a view's preset) gave its ends, coloured and dashed by link kind, with an arrow when directed.
// An edge's marks and the node the reader points at decide how strong it is.
import type { ElementDefinition, StylesheetJson } from 'cytoscape';
import { labelSpots } from '../../../src/lib/graph-preset.mjs';
import { faded, midOf, segments } from '../../../src/lib/graph-view.mjs';
import type { Arrangement, GraphSpec, Marks, Point } from '../Graph.client';
import type { Theme } from '../layer.client';

type Look = { colour: string; dash?: number[]; width: number; opacity: number };
export type DrawnEdge = Look & { id: string; source: string; target: string; points: Point[]; under: boolean; directed: boolean; marks: string[]; label?: string; spot: Point };

const DASH = { solid: undefined, dashed: [6, 4], dotted: [2, 4] };
const LABELLED = ['labelled', 'route', 'hit'];

// How an edge's marks look: a lit route in red, a cut link dashed red and faint, a faded one
// nearly gone; the overlay and the faint kinds are quiet until a node they touch is pointed at.
export function edgeLook(marks: string[], faint: boolean, pointed: 'lit' | 'dim' | null, base: { colour: string; dash?: number[] }, t: Theme): Look {
  const red = t.palette[7];
  const has = (...m: string[]) => m.some((x) => marks.includes(x));
  if (has('route', 'hit')) return { colour: red, dash: base.dash, width: has('route') ? 6 : 5, opacity: 1 };
  if (has('cut')) return { colour: red, dash: [6, 4], width: 2, opacity: 0.45 };
  if (has('faded', 'off-route')) return { ...base, width: 2, opacity: 0.18 };
  if (has('silent')) return { ...base, width: 2, opacity: 0.25 };
  if (pointed === 'lit') return { ...base, width: 3, opacity: 1 };
  if (pointed === 'dim') return { ...base, colour: faded(base.colour, t.surface, 0.15), width: 2, opacity: 1 };
  return faint ? { ...base, colour: faded(base.colour, t.surface, 0.22), width: 1.5, opacity: 1 } : { ...base, width: 2, opacity: 0.9 };
}

// The edges to draw: the hidden ones left out, the quiet ones (the overlay, the faint kinds) first
// and so under the rest, each with its look and, when it carries one, its label and where it stands.
// With `one`, only the links of that node; a link the arrangement has no route for is not in it.
export function drawnEdges(spec: GraphSpec, at: Arrangement, t: Theme, marks: Marks, pointed: string | null, one?: string): DrawnEdge[] {
  const kinds = new Map(spec.kinds.map((k) => [k.id, k]));
  const hide = new Set(marks.hidden);
  const says = (e: GraphSpec['edges'][number]) => e.always || !!marks.edges?.[e.id]?.some((m) => LABELLED.includes(m));
  const shown = spec.edges.filter((e) => at.edges[e.id] && !hide.has(e.id) && (!one || e.source === one || e.target === one));
  // the labels on show are set clear of the nodes and of each other
  const spots: Record<string, number[]> = labelSpots(shown.filter(says), at);
  return shown.map((e) => {
    const { slot, line } = kinds.get(e.kind)!;
    const own = marks.edges?.[e.id] || [];
    const near = pointed === null ? null : e.source === pointed || e.target === pointed ? 'lit' : 'dim';
    const under = e.overlay || !!e.faint;
    const points = at.edges[e.id];
    return {
      id: e.id, source: e.source, target: e.target, points, under, directed: !!e.directed,
      marks: near ? [...own, near] : own, label: says(e) ? e.label : undefined, spot: (spots[e.id] || midOf(points)) as Point,
      ...edgeLook(own, under, near, { colour: slot === null ? t.muted : t.palette[slot], dash: DASH[line] }, t),
    };
  }).sort((a, b) => rank(a) - rank(b));
}

// Which of two links that cross or share a line lies on top: one the view marks or the reader points
// at, then one that is not quiet.
const ON_TOP = ['lit', 'route', 'hit'];
const rank = (e: DrawnEdge) => (e.marks.some((m) => ON_TOP.includes(m)) ? 2 : e.marks.includes('dim') || e.under ? 0 : 1);

// Cytoscape's elements: every node as an invisible box the elements over the canvas stand on, and
// every edge pinned to the ends of its route.
export function elements(at: Arrangement, edges: DrawnEdge[]): ElementDefinition[] {
  const centre = (id: string) => { const n = at.nodes[id]; return { x: n.x + n.w / 2, y: n.y + n.h / 2 }; };
  const end = (id: string, [x, y]: Point) => { const c = centre(id); return `${x - c.x}px ${y - c.y}px`; };
  return [
    ...Object.entries(at.nodes).map(([id, n]) => ({ group: 'nodes' as const, data: { id, w: n.w, h: n.h }, position: centre(id) })),
    ...edges.map((e) => ({
      group: 'edges' as const, classes: [e.points.length > 2 && 'bent', e.dash && 'dashed', e.directed && 'directed'].filter(Boolean) as string[],
      data: {
        id: e.id, source: e.source, target: e.target, colour: e.colour, width: e.width, opacity: e.opacity, dash: e.dash,
        ...segments(e.points), from: end(e.source, e.points[0]), to: end(e.target, e.points[e.points.length - 1]),
      },
    })),
  ];
}

export const STYLE = [
  { selector: 'node', style: { shape: 'rectangle', width: 'data(w)', height: 'data(h)', 'background-opacity': 0, 'border-width': 0, events: 'no' } },
  { selector: 'edge', style: {
    'curve-style': 'straight', 'source-endpoint': 'data(from)', 'target-endpoint': 'data(to)',
    width: 'data(width)', 'line-color': 'data(colour)', opacity: 'data(opacity)',
  } },
  { selector: 'edge.bent', style: {
    'curve-style': 'segments', 'edge-distances': 'endpoints', 'segment-weights': 'data(weights)', 'segment-distances': 'data(distances)',
  } },
  { selector: 'edge.dashed', style: { 'line-style': 'dashed', 'line-dash-pattern': 'data(dash)' } },
  { selector: 'edge.directed', style: { 'target-arrow-shape': 'triangle', 'target-arrow-color': 'data(colour)' } },
] as unknown as StylesheetJson;
