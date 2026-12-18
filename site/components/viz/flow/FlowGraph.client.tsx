'use client';
// The React Flow renderer of a GraphSpec (components/viz/Graph.client.tsx names it; nothing else
// imports @xyflow/react). Nodes stand where ELK put them at build time (src/lib/graph-layout.mjs):
// the box's width picks the wide arrangement (cards) or the narrow one (compact nodes), and the
// view fits the box on mount, on every resize (maximize, restore) and on a change of layout.
// A node is a link to its page; a plain wheel scrolls the page (Ctrl + wheel zooms); on a touch
// screen a drag scrolls the page too, so the graph never traps a finger. Edges follow ELK's
// routes, coloured and dashed by link kind; the overlay is faint. window.__graphs[id] is the
// renderer-neutral test handle: its nodes, edges, layout and each node's box on screen. The
// theme follows the `dark` class on <html> (React Flow's own dark style reads it too).
import '@xyflow/react/dist/style.css';
import { BaseEdge, Controls, Handle, Position, ReactFlow, type Edge, type EdgeProps, type Node, type NodeProps, type ReactFlowInstance } from '@xyflow/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Icon, type IconName } from '../../ui/Icon';
import type { Arrangement, GraphNode, GraphSpec, Point, RendererProps } from '../Graph.client';
import { onThemeChange, theme } from '../layer.client';

export type GraphHandle = {
  library: 'xyflow'; layout: string; variant: string;
  nodes: () => string[]; edges: () => string[]; box: (id: string) => { x: number; y: number; width: number; height: number };
};

// Narrower than this, the compact arrangement fits better than the cards.
export const NARROW = 560;
const DASH = { solid: undefined, dashed: '6 4', dotted: '2 4' } as const;

type NodeData = GraphNode & { colour: string; muted: string };
type EdgeData = { points: Point[]; colour: string; dash?: string; overlay: boolean; kind: string; lit: boolean; dim: boolean };

const hidden = { opacity: 0, pointerEvents: 'none' as const, width: 1, height: 1, minWidth: 0, minHeight: 0, border: 0 };
function Anchors() {
  return (<>
    <Handle type="target" position={Position.Left} isConnectable={false} style={hidden} />
    <Handle type="source" position={Position.Right} isConnectable={false} style={hidden} />
  </>);
}

function Card({ data }: NodeProps<Node<NodeData>>) {
  return (
    <a href={data.href} data-graph-node={data.id} title={`${data.label}: ${data.sub}`}
      className="nopan flex h-full w-full items-center gap-2.5 rounded-lg border border-gray-200 bg-white px-3 shadow-sm transition-colors hover:border-primary-600 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 dark:border-gray-600 dark:bg-gray-800 dark:hover:border-primary-400 dark:hover:bg-gray-700">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: `${data.colour}26`, color: data.colour }}>
        <Icon name={data.icon as IconName} className="h-5 w-5" />
      </span>
      <span className="min-w-0 text-start leading-tight">
        <span className="block truncate text-sm font-semibold text-gray-900 dark:text-white" data-graph-label>{data.label}</span>
        <span className="block truncate text-xs text-gray-500 dark:text-gray-400">{data.sub}</span>
      </span>
      {data.badges.includes('tailnet') ? <span className="ms-auto h-2.5 w-2.5 shrink-0 rounded-full bg-green-500" title="on the tailnet" /> : null}
      <Anchors />
    </a>
  );
}

function Compact({ data }: NodeProps<Node<NodeData>>) {
  return (
    <a href={data.href} data-graph-node={data.id} title={`${data.label}: ${data.sub}`}
      className="nopan group flex h-full w-full flex-col items-center justify-start gap-1 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600">
      <span className="relative flex h-9 w-9 items-center justify-center rounded-full border-2 bg-white shadow-sm group-hover:scale-110 dark:bg-gray-800"
        style={{ borderColor: data.colour, color: data.colour }}>
        <Icon name={data.icon as IconName} className="h-5 w-5" />
        {data.badges.includes('tailnet') ? <span className="absolute -end-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-green-500 dark:border-gray-800" title="on the tailnet" /> : null}
      </span>
      <span className="max-w-full truncate text-xs font-medium text-gray-900 dark:text-white" data-graph-label>{data.label}</span>
      <Anchors />
    </a>
  );
}

// An edge drawn along its points (ELK's route, or a straight line for the overlay).
export const pathOf = (points: Point[]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ');
// The overlay is a whisper until a node it touches is pointed at; a pointed node lights its
// edges and dims the rest.
export const opacityOf = (d: Pick<EdgeData, 'overlay' | 'lit' | 'dim'>) => (d.lit ? 1 : d.dim ? 0.12 : d.overlay ? 0.22 : 0.9);
function Route({ data }: EdgeProps<Edge<EdgeData>>) {
  const d = data!;
  return <BaseEdge path={pathOf(d.points)} style={{ stroke: d.colour, strokeWidth: d.lit ? 3 : d.overlay ? 1.5 : 2, strokeDasharray: d.dash, opacity: opacityOf(d) }} />;
}

const nodeTypes = { card: Card, compact: Compact };
const edgeTypes = { route: Route };

export function elements(spec: GraphSpec, at: Arrangement, t: ReturnType<typeof theme>, pointed: string | null = null) {
  const slotOf = new Map(spec.groups.map((g) => [g.id, g.slot]));
  const colour = (slot: number | null | undefined) => (slot === null || slot === undefined ? t.muted : t.palette[slot]);
  const kinds = new Map(spec.kinds.map((k) => [k.id, k]));
  const nodes: Node<NodeData>[] = spec.nodes.map((n) => {
    const p = at.nodes[n.id];
    return {
      id: n.id, type: at.shape, position: { x: p.x, y: p.y }, width: p.w, height: p.h, draggable: false, selectable: false,
      data: { ...n, colour: colour(slotOf.get(n.group)), muted: t.muted },
    };
  });
  const edges: Edge<EdgeData>[] = spec.edges.map((e) => {
    const k = kinds.get(e.kind)!;
    return {
      id: e.id, source: e.source, target: e.target, type: 'route', selectable: false, focusable: false,
      data: {
        points: at.edges[e.id], colour: colour(k.slot), dash: DASH[k.line], overlay: e.overlay, kind: e.kind,
        lit: pointed !== null && (e.source === pointed || e.target === pointed), dim: pointed !== null && e.source !== pointed && e.target !== pointed,
      },
    };
  });
  return { nodes, edges };
}

export function FlowGraph({ id, spec, layout }: RendererProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const flow = useRef<ReactFlowInstance<Node<NodeData>, Edge<EdgeData>> | null>(null);
  const [narrow, setNarrow] = useState(false);
  const [tone, setTone] = useState(theme);
  const [coarse, setCoarse] = useState(false);
  const [pointed, setPointed] = useState<string | null>(null);
  const variant = narrow ? 'narrow' : 'wide';
  const arrangement = (spec.layouts[layout] || spec.layouts[spec.layout.kind])[variant];
  const { nodes, edges } = useMemo(() => elements(spec, arrangement, tone, pointed), [spec, arrangement, tone, pointed]);
  const fit = useCallback(() => { void flow.current?.fitView({ padding: '16px', maxZoom: 1.25, minZoom: 0.2 }); }, []);

  useEffect(() => {
    const el = wrap.current!;
    setCoarse(matchMedia('(pointer: coarse)').matches);
    const resize = new ResizeObserver(() => { setNarrow(el.clientWidth < NARROW); requestAnimationFrame(fit); });
    resize.observe(el);
    const unwatch = onThemeChange(() => setTone(theme()));
    return () => { resize.disconnect(); unwatch(); };
  }, [fit]);
  useEffect(() => {
    const el = wrap.current!;
    const handle: GraphHandle = {
      library: 'xyflow', layout, variant,
      nodes: () => spec.nodes.map((n) => n.id),
      edges: () => spec.edges.map((e) => e.id),
      box: (n) => el.querySelector(`[data-graph-node="${CSS.escape(n)}"]`)!.getBoundingClientRect().toJSON(),
    };
    window.__graphs = { ...window.__graphs, [id]: handle };
  }, [id, spec, layout, variant]);

  return (
    <div ref={wrap} className="h-full w-full" data-graph-variant={variant} onFocus={(e) => setPointed((e.target as HTMLElement).dataset.graphNode ?? null)} onBlur={() => setPointed(null)}>
      {/* a new arrangement is a new view: remounting lets fitView measure the nodes it will show */}
      <ReactFlow key={`${layout}-${variant}`} nodes={nodes} edges={edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes}
        onInit={(i) => { flow.current = i; fit(); }} fitView fitViewOptions={{ padding: '16px', maxZoom: 1.25, minZoom: 0.2 }}
        onNodeMouseEnter={(_, n) => setPointed(n.id)} onNodeMouseLeave={() => setPointed(null)}
        proOptions={{ hideAttribution: true }}
        nodesDraggable={false} nodesConnectable={false} elementsSelectable={false} nodesFocusable={false} edgesFocusable={false}
        zoomOnScroll={false} panOnScroll={false} preventScrolling={false} zoomOnDoubleClick={false}
        zoomActivationKeyCode="Control" panOnDrag={!coarse} minZoom={0.2} maxZoom={2}
        style={{ background: 'transparent' }}>
        {narrow ? null : <Controls showInteractive={false} position="top-left" />}
      </ReactFlow>
    </div>
  );
}
