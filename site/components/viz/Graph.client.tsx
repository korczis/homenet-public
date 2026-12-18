'use client';
// The one graph component: a GraphSpec (src/lib/graph-spec.mjs, positions from
// src/lib/graph-layout.mjs or src/lib/graph-preset.mjs) drawn inside the layer's maximizable
// Frame, by a renderer named here and nowhere else, so the library that draws a graph changes in
// one place. The renderer's code is loaded with import() when the graph comes near the viewport;
// the layer's track() holds body[data-ready] for a graph that opens there. When it cannot be
// loaded the box says so and shows the list instead. A view marks what it
// lights (a route, a stopped machine, a faded neighbourhood) by node and edge id, hides the
// edges it filters out, and hears clicks on a node, an edge and the background; a node is still
// a link to its page (the caller's link function), so a modified click opens it. The arrangement
// is the reader's (a Layout select, kept in the address as ?<id>=rings) unless the view holds it
// itself. The nodes and links stay readable as a list for a screen reader.
import { useEffect, useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from 'react';
import { Button } from '../ui/Button';
import { Select } from './Controls';
import { Frame } from './Frame.client';
import { onThemeChange, theme, track } from './layer.client';
import { getState, setState } from './url-state.client';

declare global {
  // every graph of the page by its box id: the renderer's neutral handle (GraphHandle)
  interface Window { __graphs?: Record<string, unknown> }
}

export type Point = [number, number];
export type Placed = { x: number; y: number; w: number; h: number };
export type Arrangement = {
  width: number; height: number; shape: 'card' | 'compact' | 'phone'; nodes: Record<string, Placed>; edges: Record<string, Point[]>;
};
export type GraphNode = {
  id: string; label: string; group: string; sub: string; href?: string; size: number; virtual: boolean; icon: string; badges: string[];
};
export type GraphEdge = {
  id: string; source: string; target: string; kind: string; cost: number; overlay: boolean;
  label?: string; directed?: boolean; faint?: boolean; always?: boolean;
};
export type GraphSpec = {
  nodes: GraphNode[]; edges: GraphEdge[];
  groups: { id: string; label: string; slot: number | null; icon: string }[];
  kinds: { id: string; label: string; slot: number | null; line: 'solid' | 'dashed' | 'dotted' }[];
  layout: { kind: string; root?: string };
  layouts: Record<string, { wide: Arrangement; narrow: Arrangement }>;
};
// What a view lights, by id: a node's marks (route, hit, selected, stopped, lost, choke, broken,
// faded, silent) and an edge's (route, hit, cut, labelled, faded, silent); hidden edges are not
// drawn at all.
export type Marks = { nodes?: Record<string, string[]>; edges?: Record<string, string[]>; hidden?: string[] };
export type Handlers = { node?: (id: string) => void; edge?: (id: string) => void; background?: () => void };
// `one`: in a box as narrow as a phone's only the links of this node are drawn, and a tap on
// another calls `pick`.
export type RendererProps = { id: string; spec: GraphSpec; layout: string; marks: Marks; on: Handlers; one?: string; pick: (id: string) => void };

// The renderers, by name: the only place a graph library is chosen.
export const RENDERERS: Record<string, () => Promise<ComponentType<RendererProps>>> = {
  cytoscape: () => import('./cytoscape/CytoscapeGraph.client').then((m) => m.CytoscapeGraph),
};

// What the colours and lines mean, from the spec: the kinds of link and the tailnet badge.
const DASH = { solid: '', dashed: '6 4', dotted: '2 4' };
export function Legend({ spec }: { spec: GraphSpec }) {
  const [palette, setPalette] = useState<string[]>([]);
  useEffect(() => {
    setPalette(theme().palette);
    return onThemeChange(() => setPalette(theme().palette));
  }, []);
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-2 text-xs text-gray-600 dark:text-gray-400" data-graph-legend>
      {spec.kinds.map((k) => (
        <li key={k.id} className="inline-flex items-center gap-1.5">
          <svg width="22" height="6" aria-hidden="true"><line x1="0" y1="3" x2="22" y2="3" strokeWidth="2.5" strokeDasharray={DASH[k.line]} stroke={(k.slot !== null && palette[k.slot]) || 'currentColor'} /></svg>
          {k.label}
        </li>
      ))}
      {spec.nodes.some((n) => n.badges.includes('tailnet'))
        ? <li className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-green-500" aria-hidden="true" />on the tailnet</li> : null}
    </ul>
  );
}

// In a frame as narrow as a phone's the box grows to the rows of the narrow arrangement, so the
// names are drawn unscaled and the page, not the graph, scrolls (the frame does when maximized).
const PHONE_BOX = '@max-[38rem]:h-auto @max-[38rem]:max-h-none @max-[38rem]:min-h-0 @max-[38rem]:aspect-auto [.viz-max_&]:overflow-y-auto';

// How far from the viewport a graph starts to load, so it is drawn by the time it is seen.
const NEAR = '400px 0px';

const NONE: Marks = {};
const QUIET: Handlers = {};

export function Graph({ id, title, label, spec, layouts, layout: held, renderer = 'cytoscape', height = 'h-[30rem]', controls, marks = NONE, on = QUIET, one, children }: {
  id: string; title: string; label: string; spec: GraphSpec;
  // the reader's choice of arrangement ([value, label]); or `layout`, when the view holds it
  layouts?: [string, string][]; layout?: string;
  renderer?: string; height?: string; controls?: ReactNode; marks?: Marks; on?: Handlers; children?: ReactNode;
  // a graph with too many links for a phone: there it shows one node's at a time, first this one's
  // (then the reader's choice, kept in the address as ?of=)
  one?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const fallback = { [id]: spec.layout.kind };
  const [chosen, setChosen] = useState(spec.layout.kind);
  const [Renderer, setRenderer] = useState<ComponentType<RendererProps> | null>(null);
  const [failed, setFailed] = useState(false);
  const [of, setOf] = useState(one);
  useEffect(() => {
    const asked = getState(fallback)[id];
    if (layouts?.some(([v]) => v === asked)) setChosen(asked);
    if (one) setOf(getState({ of: one }).of);
    let leave = () => {};
    // settled once the graph is drawn, has failed, turns out to be further down the page, or left
    track(new Promise<void>((settle) => {
      const near = new IntersectionObserver((seen) => {
        if (!seen.some((s) => s.isIntersecting)) return settle();
        near.disconnect();
        return RENDERERS[renderer]().then((r) => setRenderer(() => r), (e) => { console.error(e); setFailed(true); }).then(settle);
      }, { rootMargin: NEAR });
      near.observe(box.current!);
      leave = () => { near.disconnect(); settle(); };
    }));
    return () => leave();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const choose = (v: string) => { setChosen(v); setState({ [id]: v }, fallback); };
  const layout = held ?? chosen;
  const rows = (spec.layouts[layout] || spec.layouts[spec.layout.kind]).narrow.height;
  // a filter may have dropped the chosen node: then the first one is back
  const picked = spec.nodes.some((n) => n.id === of) ? of : one;
  const pick = (n: string) => { setOf(n); setState({ of: n }, { of: one! }); };
  const name = (n: string) => spec.nodes.find((x) => x.id === n)!.label;
  return (
    <Frame id={id} title={title} label={label} height={`${height} ${PHONE_BOX}`} boxRef={box}
      boxProps={{ 'data-graph': renderer, 'data-layout': layout }}
      controls={<>
        {layouts && <Select id={`${id}-layout`} label="Layout" options={layouts} value={layout} onChange={choose} />}
        {controls}
      </>}>
      {failed && <p role="alert" className="mb-3 text-base text-gray-900 sm:text-sm dark:text-white" data-graph-error>The drawing could not be loaded. Its nodes and links are listed here; reload the page to try again.</p>}
      <div className={failed ? 'max-h-80 overflow-y-auto text-base text-gray-600 sm:text-sm dark:text-gray-400' : 'sr-only'} tabIndex={failed ? 0 : undefined} data-graph-text>
        <ul>{spec.nodes.map((n) => <li key={n.id}>{n.href ? <a href={n.href}>{n.label}</a> : n.label}, {n.sub}</li>)}</ul>
        <ul>{spec.edges.map((e) => <li key={e.id}>{name(e.source)} to {name(e.target)}: {e.label || e.kind}</li>)}</ul>
        {children}
      </div>
      <div className={failed ? 'hidden' : 'flex h-full flex-col'}>
        {picked && (
          <div className="hidden flex-wrap items-center justify-between gap-2 pb-4 text-base text-gray-600 @max-[38rem]:flex dark:text-gray-400" data-graph-one={picked}>
            <p aria-live="polite">Links of <strong className="text-gray-900 dark:text-white">{name(picked)}</strong>: {spec.edges.filter((e) => e.source === picked || e.target === picked).length}. Tap another node to see its links.</p>
            <Button variant="alternative" onClick={() => on.node!(picked)}>Details of {name(picked)}</Button>
          </div>
        )}
        <div className="min-h-0 flex-1 @max-[38rem]:h-(--graph-rows) @max-[38rem]:flex-none" style={{ '--graph-rows': `${rows + 4}px` } as CSSProperties}>{Renderer && <Renderer id={id} spec={spec} layout={layout} marks={marks} on={on} one={picked} pick={pick} />}</div>
        <Legend spec={spec} />
      </div>
    </Frame>
  );
}
