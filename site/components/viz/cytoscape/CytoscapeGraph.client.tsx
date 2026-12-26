'use client';
// The Cytoscape.js renderer of a GraphSpec (components/viz/Graph.client.tsx names it; nothing else
// imports cytoscape). Cytoscape holds the graph, its viewport (zoom, pan, fit) and the drawing of
// the edges; the nodes and the labels are elements in a layer that follows the viewport
// (nodes.client.tsx), so a node stays a link. Nodes stand where their arrangement put them (ELK at
// build time, or graph-preset.mjs): the box picks the wide arrangement, the middle one where the
// names of the wide one could not be read, or a phone's (graph-view.mjs variantOf), and the view fits the box on mount, on every resize (maximize,
// restore), on a change of layout and when the nodes change. A view that hears a node's click
// takes a plain click and leaves a modified one (a new tab) to the link. The page keeps its own
// scrolling (gestures.client.ts). window.__graphs[id] is the renderer-neutral test handle. The
// theme follows the `dark` class on <html>.
import cytoscape from 'cytoscape';
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type FocusEvent } from 'react';
import { fitted, hitEdge, MARGIN, variantOf } from '../../../src/lib/graph-view.mjs';
import { middleOf } from '../../../src/lib/graph-preset.mjs';
import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';
import type { Handlers, Point, RendererProps } from '../Graph.client';
import { onThemeChange, theme } from '../layer.client';
import { drawnEdges, elements, STYLE } from './edges.client';
import { gestures, type View } from './gestures.client';
import { NodeBox, nodeLook, type NodeData } from './nodes.client';

type Rect = { x: number; y: number; width: number; height: number };
export type GraphHandle = {
  library: 'cytoscape'; layout: string; variant: string;
  nodes: () => string[]; edges: () => string[]; box: (id: string) => Rect;
  marked: (mark: string, of?: 'nodes' | 'edges') => string[]; labelled: () => string[];
  route: (id: string) => { source: string; target: string; points: { x: number; y: number }[] };
  edgePoint: (id: string) => { x: number; y: number }; empty: () => { x: number; y: number };
  zoom: () => number; pan: () => { x: number; y: number };
};

// How far the fit may zoom (its margins: graph-view.mjs).
const LIMITS = { least: 0.2, most: 1.25 };

export function CytoscapeGraph({ id, spec, layout, marks, on, one, pick, links, own }: RendererProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const graph = useRef<cytoscape.Core>(null);
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);
  const [tone, setTone] = useState(theme);
  const [pointed, setPointed] = useState<string | null>(null);
  const [moved, setMoved] = useState(false);
  const layouts = spec.layouts[layout] || spec.layouts[spec.layout.kind];
  const variant = box ? variantOf(layouts, box.width, box.height, own) : 'wide';
  const narrow = variant === 'narrow';
  const at = layouts[variant]!;
  // a phone draws the links of one node at a time when the view asks for it, and a tap picks it
  const only = narrow ? one : undefined;
  const edges = useMemo(() => drawnEdges(spec, at, tone, marks, only ?? pointed, only), [spec, at, tone, marks, pointed, only]);
  const nodes = useMemo(() => {
    const slotOf = new Map(spec.groups.map((g) => [g.id, g.slot]));
    const near = new Set(edges.flatMap((e) => [e.source, e.target]));
    // the node the reader points at and what it is linked to stay; the rest fades with its links
    const lit = new Set(edges.filter((e) => e.marks.includes('lit')).flatMap((e) => [e.source, e.target]));
    const place = (n: string) => (n === only ? ['selected'] : only && !near.has(n) ? ['aside'] : !only && lit.size && !lit.has(n) ? ['dim'] : []);
    return spec.nodes.filter((n) => at.nodes[n.id]).map((n) => {
      const slot = slotOf.get(n.group) ?? null;
      const own = [...(marks.nodes?.[n.id] || []), ...place(n.id)];
      return { ...n, colour: slot === null ? tone.muted : tone.palette[slot], marks: own, look: nodeLook(own, tone) };
    });
  }, [spec, at, tone, marks, edges, only]);

  const fit = useCallback(() => {
    const el = wrap.current!;
    const { zoom, pan } = fitted([...Object.values(at.nodes), ...Object.values(at.edges).flat().map(([x, y]) => ({ x, y, w: 0, h: 0 }))], { width: el.clientWidth, height: el.clientHeight }, MARGIN[narrow ? 'narrow' : 'wide'], LIMITS);
    graph.current!.viewport({ zoom, pan });
    setMoved(false);
  }, [at, narrow]);

  // What the listeners below read: the state of the last drawing, so they are attached once.
  const hears = only ? pick : on.node;
  const now = useRef({ on, edges, fit, hears });
  now.current = { on, edges, fit, hears };
  const click = useCallback((n: string) => now.current.hears!(n), []);
  const view = useMemo<View>(() => ({
    zoomBy: (by, point) => {
      const cy = graph.current!;
      const [x, y] = point || [cy.width() / 2, cy.height() / 2];
      cy.zoom({ level: cy.zoom() * by, renderedPosition: { x, y } });
      setMoved(true);
    },
    panBy: (x, y) => { graph.current!.panBy({ x, y }); setMoved(true); },
    fit: () => now.current.fit(),
  }), []);

  useLayoutEffect(() => {
    const el = wrap.current!;
    const cy = cytoscape({
      container: canvas.current!, style: STYLE, layout: { name: 'preset' }, minZoom: LIMITS.least, maxZoom: 2,
      userZoomingEnabled: false, userPanningEnabled: false, boxSelectionEnabled: false, autounselectify: true, autoungrabify: true,
    });
    graph.current = cy;
    const follow = () => { const { x, y } = cy.pan(); layer.current!.style.transform = `translate(${x}px, ${y}px) scale(${cy.zoom()})`; };
    const under = (e: cytoscape.EventObject) => hitEdge(now.current.edges, [e.position.x, e.position.y], cy.zoom());
    const letGo = gestures(el, view);
    cy.on('viewport', follow);
    cy.on('mousemove', (e) => { canvas.current!.style.cursor = now.current.on.edge && under(e) ? 'pointer' : ''; });
    cy.on('tap', (e) => {
      const { edge, background } = now.current.on;
      const hit = under(e);
      if (hit) edge?.(hit);
      else background?.();
    });
    const measure = () => setBox({ width: el.clientWidth, height: el.clientHeight });
    const resize = new ResizeObserver(() => { measure(); cy.resize(); now.current.fit(); });
    resize.observe(el);
    const unwatch = onThemeChange(() => setTone(theme()));
    measure();
    return () => { resize.disconnect(); unwatch(); letGo(); cy.destroy(); };
  }, [view]);

  useLayoutEffect(() => {
    const cy = graph.current!;
    cy.batch(() => { cy.elements().remove(); cy.add(elements(at, edges)); });
  }, [at, edges]);
  // new nodes (a filter that drops some) or another arrangement fit the box again
  useLayoutEffect(() => {
    fit();
    wrap.current!.closest('[data-graph]')!.setAttribute('data-synced', 'true');
  }, [fit, spec.nodes.length]);

  useLayoutEffect(() => {
    const el = wrap.current!;
    const cy = graph.current!;
    const of = { nodes, edges };
    const toScreen = ([x, y]: Point) => {
      const [r, p, z] = [el.getBoundingClientRect(), cy.pan(), cy.zoom()];
      return { x: r.x + p.x + x * z, y: r.y + p.y + y * z };
    };
    const handle: GraphHandle = {
      library: 'cytoscape', layout, variant,
      nodes: () => nodes.map((n) => n.id),
      // what Cytoscape holds, not what it was given
      edges: () => graph.current!.edges().map((e) => e.id()),
      box: (n) => el.querySelector(`[data-graph-node="${CSS.escape(n)}"]`)!.getBoundingClientRect().toJSON(),
      marked: (m, which) => (which ? of[which] : [...nodes, ...edges]).filter((x) => x.marks.includes(m)).map((x) => x.id).sort(),
      labelled: () => edges.filter((e) => e.label).map((e) => e.id).sort(),
      route: (e) => { const { source, target, points } = edges.find((d) => d.id === e)!; return { source, target, points: points.map(toScreen) }; },
      edgePoint: (e) => toScreen(middleOf(e, at.edges) as Point),
      empty: () => {
        const { width, height } = at;
        for (let y = 0; y < height; y += 12) {
          for (let x = 0; x < width; x += 12) {
            const p = toScreen([x, y]);
            if (!hitEdge(edges, [x, y], cy.zoom()) && canvas.current!.contains(document.elementFromPoint(p.x, p.y))) return p;
          }
        }
        throw new Error(`no empty point in graph ${id}`);
      },
      zoom: () => cy.zoom(),
      pan: () => ({ ...cy.pan() }),
    };
    window.__graphs = { ...window.__graphs, [id]: handle };
  }, [id, at, nodes, edges, layout, variant]);

  // The keyboard may reach a node that a zoom moved out of the box: it comes to the middle.
  const focus = (e: FocusEvent) => {
    const node = (e.target as HTMLElement).dataset.graphNode;
    setPointed(node ?? null);
    if (!node) return;
    const [b, n] = [wrap.current!.getBoundingClientRect(), e.target.getBoundingClientRect()];
    const seen = n.left >= b.left - 1 && n.right <= b.right + 1 && n.top >= b.top - 1 && n.bottom <= b.bottom + 1;
    if (!seen) view.panBy(b.x + b.width / 2 - n.x - n.width / 2, b.y + b.height / 2 - n.y - n.height / 2);
  };

  const listens = Boolean(hears);
  return (
    <div ref={wrap} className="relative h-full w-full touch-pan-y overflow-clip" data-graph-variant={variant} onFocus={focus} onBlur={() => setPointed(null)}>
      {/* Cytoscape makes its container position: relative, so the box that fills is around it */}
      <div className="absolute inset-0"><div ref={canvas} className="h-full w-full cursor-grab active:cursor-grabbing" aria-hidden="true" data-graph-canvas /></div>
      <div ref={layer} className="pointer-events-none absolute start-0 top-0 origin-top-left">
        {edges.filter((e) => e.label).map((e) => (
          <span key={e.id} data-edge-label={e.id} style={{ left: e.spot[0], top: e.spot[1] - 17 }}
            className="absolute -translate-x-1/2 whitespace-nowrap rounded bg-white/85 px-1 text-xs leading-[18px] text-gray-600 dark:bg-gray-800/85 dark:text-gray-300">{e.label}</span>
        ))}
        {nodes.map((n) => {
          const p = at.nodes[n.id];
          return (
            <div key={n.id} className="pointer-events-auto absolute" style={{ left: p.x, top: p.y, width: p.w, height: p.h }}
              onMouseEnter={() => setPointed(n.id)} onMouseLeave={() => setPointed(null)}>
              <NodeBox data={{ ...n, click: listens && !(links && n.href) ? click : undefined } as NodeData} shape={at.shape} width={p.w} />
            </div>
          );
        })}
      </div>
      {narrow && !moved ? null : (
        <div className="absolute start-2 top-2 flex flex-col rounded-lg border border-gray-200 bg-white shadow-sm dark:border-gray-600 dark:bg-gray-800" role="group" aria-label="Přiblížení / Zoom" data-graph-tools>
          {narrow ? null : <>
            <Button variant="icon" size="icon" aria-label="Přiblížit / Zoom in" title="Přiblížit (Ctrl nebo Cmd + kolečko, dva prsty, +) / Zoom in (Ctrl or Cmd + wheel, two fingers, +)" onClick={() => view.zoomBy(1.25)}><Icon name="zoomIn" className="h-5 w-5" /></Button>
            <Button variant="icon" size="icon" aria-label="Oddálit / Zoom out" title="Oddálit (-) / Zoom out (-)" onClick={() => view.zoomBy(0.8)}><Icon name="zoomOut" className="h-5 w-5" /></Button>
          </>}
          <Button variant="icon" size="icon" aria-label="Přizpůsobit graf / Fit the graph" title="Přizpůsobit graf (0) / Fit the graph (0)" onClick={view.fit}><Icon name="fit" className="h-5 w-5" /></Button>
        </div>
      )}
    </div>
  );
}
