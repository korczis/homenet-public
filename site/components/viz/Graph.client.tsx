'use client';
// The one graph component: a GraphSpec (src/lib/graph-spec.mjs, positions from
// src/lib/graph-layout.mjs) drawn inside the layer's maximizable Frame, by a renderer named
// here and nowhere else, so the library that draws a graph changes in one place. The renderer's
// code is loaded with import() when the first graph of the page mounts, and the layer's track()
// holds body[data-ready] until it has. The arrangement the reader picks is kept in the address
// (?<id>=rings); the nodes and links stay readable as a list for a screen reader.
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { Select } from './Controls';
import { Frame } from './Frame.client';
import { onThemeChange, theme, track } from './layer.client';
import { getState, setState } from './url-state.client';

export type Point = [number, number];
export type Placed = { x: number; y: number; w: number; h: number };
export type Arrangement = {
  width: number; height: number; shape: 'card' | 'compact'; nodes: Record<string, Placed>; edges: Record<string, Point[]>;
};
export type GraphNode = {
  id: string; label: string; group: string; sub: string; href: string; size: number; virtual: boolean; icon: string; badges: string[];
};
export type GraphEdge = { id: string; source: string; target: string; kind: string; cost: number; overlay: boolean };
export type GraphSpec = {
  nodes: GraphNode[]; edges: GraphEdge[];
  groups: { id: string; label: string; slot: number | null; icon: string }[];
  kinds: { id: string; label: string; slot: number; line: 'solid' | 'dashed' | 'dotted' }[];
  layout: { kind: string; root: string };
  highlight: { path?: string[]; selected?: string };
  layouts: Record<string, { wide: Arrangement; narrow: Arrangement }>;
};
export type RendererProps = { id: string; spec: GraphSpec; layout: string };

// The renderers, by name: the only place a graph library is chosen.
export const RENDERERS: Record<string, () => Promise<ComponentType<RendererProps>>> = {
  flow: () => import('./flow/FlowGraph.client').then((m) => m.FlowGraph),
};

// What the colours and lines mean, from the spec: the link kinds and the tailnet badge.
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
          <svg width="22" height="6" aria-hidden="true"><line x1="0" y1="3" x2="22" y2="3" strokeWidth="2.5" strokeDasharray={DASH[k.line]} stroke={palette[k.slot] || 'currentColor'} /></svg>
          {k.label}
        </li>
      ))}
      {spec.nodes.some((n) => n.badges.includes('tailnet'))
        ? <li className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-green-500" aria-hidden="true" />on the tailnet</li> : null}
    </ul>
  );
}

export function Graph({ id, title, label, spec, layouts, renderer = 'flow', height = 'h-[30rem]', controls }: {
  id: string; title: string; label: string; spec: GraphSpec; layouts: [string, string][];
  renderer?: string; height?: string; controls?: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const fallback = { [id]: spec.layout.kind };
  const [layout, setLayout] = useState(spec.layout.kind);
  const [Renderer, setRenderer] = useState<ComponentType<RendererProps> | null>(null);
  useEffect(() => {
    const asked = getState(fallback)[id];
    setLayout(layouts.some(([v]) => v === asked) ? asked : spec.layout.kind);
    track(RENDERERS[renderer]().then((r) => setRenderer(() => r)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const choose = (v: string) => { setLayout(v); setState({ [id]: v }, fallback); };
  const name = (n: string) => spec.nodes.find((x) => x.id === n)!.label;
  return (
    <Frame id={id} title={title} label={label} height={height} boxRef={box}
      boxProps={{ 'data-graph': renderer, 'data-layout': layout }}
      controls={<>
        {/* a GraphSpec always carries every arrangement (scripts/elk-layout.mjs), so there is always
            a choice; no branch here that no page takes, which the minifier would fold into its
            neighbours' lines and the e2e coverage gate would read as unrun */}
        <Select id={`${id}-layout`} label="Layout" options={layouts} value={layout} onChange={choose} />
        {controls}
      </>}>
      <div className="sr-only">
        <ul>{spec.nodes.map((n) => <li key={n.id}><a href={n.href}>{n.label}</a>, {n.sub}</li>)}</ul>
        <ul>{spec.edges.map((e) => <li key={e.id}>{name(e.source)} to {name(e.target)}: {e.kind}</li>)}</ul>
      </div>
      <div className="flex h-full flex-col">
        <div className="min-h-0 flex-1">{Renderer ? <Renderer id={id} spec={spec} layout={layout} /> : null}</div>
        <Legend spec={spec} />
      </div>
    </Frame>
  );
}
