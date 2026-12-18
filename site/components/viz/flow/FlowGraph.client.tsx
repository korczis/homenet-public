'use client';
// The React Flow renderer of a GraphSpec (components/viz/Graph.client.tsx names it; nothing else
// imports @xyflow/react). Nodes stand where their arrangement put them (ELK at build time, or a
// view's preset centres): the box's width picks the wide arrangement (cards) or the narrow one
// (compact nodes), and the view fits the box on mount, on every resize (maximize, restore), on
// a change of layout and when the nodes change. A node is a link to its page; a view that hears
// a node's click takes a plain click and leaves a modified one (a new tab) to the link. A plain
// wheel scrolls the page (Ctrl + wheel zooms); on a touch screen a drag scrolls the page too, so
// the graph never traps a finger. Edges follow their routes, coloured and dashed by link kind,
// with an arrow when directed and a label when the view marks them. The view's marks style the
// nodes and edges and are written on them (data-marks). window.__graphs[id] is the
// renderer-neutral test handle. The theme follows the `dark` class on <html>.
import '@xyflow/react/dist/style.css';
import {
  BaseEdge, Controls, Handle, MarkerType, Position, ReactFlow,
  type Edge, type EdgeProps, type Node, type NodeProps, type ReactFlowInstance,
} from '@xyflow/react';
import { labelSpots } from '../../../src/lib/graph-preset.mjs';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { Icon, type IconName } from '../../ui/Icon';
import type { Arrangement, GraphNode, GraphSpec, Handlers, Marks, Point, RendererProps } from '../Graph.client';
import { onThemeChange, theme, type Theme } from '../layer.client';

type Rect = { x: number; y: number; width: number; height: number };
export type GraphHandle = {
  library: 'xyflow'; layout: string; variant: string;
  nodes: () => string[]; edges: () => string[]; box: (id: string) => Rect;
  marked: (mark: string, of?: 'nodes' | 'edges') => string[]; labelled: () => string[];
  edgePoint: (id: string) => { x: number; y: number }; empty: () => { x: number; y: number };
  zoom: () => number;
};

// Narrower than this, the compact arrangement fits better than the cards.
export const NARROW = 560;
const DASH = { solid: undefined, dashed: '6 4', dotted: '2 4' } as const;

type NodeData = GraphNode & { colour: string; marks: string[]; look: CSSProperties; click?: (id: string) => void };
type EdgeData = { points: Point[]; colour: string; dash?: string; width: number; opacity: number; marks: string[]; label?: string; reach: number; spot: Point };

// How a node's marks look: a halo for a single point of failure or a lost machine, a ring for a
// lit route, a broken part or the chosen node, a dashed border for a stopped machine, and
// transparency for what fades.
export function nodeLook(marks: string[], t: Theme): CSSProperties {
  const red = t.palette[7];
  const has = (...m: string[]) => m.some((x) => marks.includes(x));
  const rings = [
    has('broken') ? `0 0 0 4px ${red}` : '', has('route', 'hit') ? `0 0 0 3px ${red}` : '',
    has('selected') ? `0 0 0 3px ${t.ink}` : '', has('lost', 'choke') ? `0 0 0 9px ${t.palette[3]}8c` : '',
  ].filter(Boolean);
  const opacity = has('faded', 'off-route') ? 0.18 : has('silent') ? 0.25 : has('stopped') ? 0.55 : undefined;
  return {
    boxShadow: rings.join(', ') || undefined, opacity,
    ...(has('stopped') ? { borderStyle: 'dashed', borderColor: red, borderWidth: 2 } : {}),
  };
}

// How an edge's marks look: a lit route in red, a cut link dashed red and faint, a faded one
// nearly gone; the overlay and the faint kinds are quiet until a node they touch is pointed at.
export function edgeLook(marks: string[], faint: boolean, pointed: 'lit' | 'dim' | null, base: { colour: string; dash?: string }, t: Theme) {
  const red = t.palette[7];
  const has = (...m: string[]) => m.some((x) => marks.includes(x));
  if (has('route', 'hit')) return { colour: red, dash: base.dash, width: has('route') ? 6 : 5, opacity: 1 };
  if (has('cut')) return { colour: red, dash: '6 4', width: 2, opacity: 0.45 };
  if (has('faded', 'off-route')) return { ...base, width: 2, opacity: 0.18 };
  if (has('silent')) return { ...base, width: 2, opacity: 0.25 };
  if (pointed === 'lit') return { ...base, width: 3, opacity: 1 };
  if (pointed === 'dim') return { ...base, width: 2, opacity: 0.12 };
  return { ...base, width: faint ? 1.5 : 2, opacity: faint ? 0.22 : 0.9 };
}

const LABELLED = ['labelled', 'route', 'hit'];

const hidden = { opacity: 0, pointerEvents: 'none' as const, width: 1, height: 1, minWidth: 0, minHeight: 0, border: 0 };
function Anchors() {
  return (<>
    <Handle type="target" position={Position.Left} isConnectable={false} style={hidden} />
    <Handle type="source" position={Position.Right} isConnectable={false} style={hidden} />
  </>);
}

// A plain click goes to the view when it listens; any other click (a new tab, a middle click)
// and a view that does not listen leave it to the link.
function onClick(data: NodeData) {
  return (e: MouseEvent) => {
    if (!data.click || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    data.click(data.id);
  };
}

// A node with a page is a link to it; one without is a button, so the keyboard reaches both.
const boxOf = (data: NodeData) => (data.href ? 'a' : 'button') as 'a';

function Card({ data }: NodeProps<Node<NodeData>>) {
  const Box = boxOf(data);
  return (
    <Box href={data.href} onClick={onClick(data)} data-graph-node={data.id} data-marks={data.marks.join(' ')} data-badges={data.badges.join(' ')}
      title={`${data.label}: ${data.sub}`} style={data.look}
      className="nopan flex h-full w-full cursor-pointer items-center gap-2.5 rounded-lg border border-gray-200 bg-white px-3 shadow-sm transition-colors hover:border-primary-600 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 dark:border-gray-600 dark:bg-gray-800 dark:hover:border-primary-400 dark:hover:bg-gray-700">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: `${data.colour}26`, color: data.colour }}>
        <Icon name={data.icon as IconName} className="h-5 w-5" />
      </span>
      <span className="min-w-0 text-start leading-tight">
        <span className="block truncate text-sm font-semibold text-gray-900 dark:text-white" data-graph-label>{data.label}</span>
        <span className="block truncate text-xs text-gray-500 dark:text-gray-400" data-graph-sub>{data.sub}</span>
      </span>
      {data.badges.includes('tailnet') ? <span className="ms-auto h-2.5 w-2.5 shrink-0 rounded-full bg-green-500" title="on the tailnet" /> : null}
      <Anchors />
    </Box>
  );
}

// A round icon with its name under it. On a phone the name takes the lines it needs, over the
// links that pass behind it.
const NAME: Record<string, string> = {
  compact: 'truncate text-xs',
  phone: 'wrap-anywhere rounded bg-white px-0.5 text-center text-[13px] leading-4 dark:bg-gray-800',
};
function Compact({ data, type }: NodeProps<Node<NodeData>>) {
  const { opacity, ...ring } = data.look;
  const Box = boxOf(data);
  return (
    <Box href={data.href} onClick={onClick(data)} data-graph-node={data.id} data-marks={data.marks.join(' ')} data-badges={data.badges.join(' ')}
      title={`${data.label}: ${data.sub}`} style={{ opacity }}
      className="nopan group flex h-full w-full cursor-pointer flex-col items-center justify-start gap-1 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600">
      <span className="relative flex h-9 w-9 items-center justify-center rounded-full border-2 bg-white shadow-sm group-hover:scale-110 dark:bg-gray-800"
        style={{ borderColor: data.colour, color: data.colour, ...ring }}>
        <Icon name={data.icon as IconName} className="h-5 w-5" />
        {data.badges.includes('tailnet') ? <span className="absolute -end-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-green-500 dark:border-gray-800" title="on the tailnet" /> : null}
      </span>
      <span className={`max-w-full font-medium text-gray-900 dark:text-white ${NAME[type]}`} data-graph-label>{data.label}</span>
      <Anchors />
    </Box>
  );
}

// An edge drawn along its points (its route, or a straight line).
export const pathOf = (points: Point[]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ');
// The point halfway along a polyline: where its label stands and where a test clicks it.
export function midOf(points: Point[]): Point {
  const steps = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]));
  const half = steps.reduce((sum, len) => sum + len, 0) / 2;
  let before = 0;
  // the step that reaches half the length; a line of no length has its middle at its start
  const i = Math.max(0, steps.findIndex((len) => { before += len; return before >= half; }));
  const back = steps[i] ? (before - half) / steps[i] : 0;
  const [p, q] = [points[i], points[i + 1]];
  return [q[0] - (q[0] - p[0]) * back, q[1] - (q[1] - p[1]) * back];
}

function Route({ id, data, markerEnd }: EdgeProps<Edge<EdgeData>>) {
  const d = data!;
  const [x, y] = d.spot;
  return (
    <g data-graph-edge={id} data-marks={d.marks.join(' ')}>
      <BaseEdge path={pathOf(d.points)} markerEnd={markerEnd} interactionWidth={d.reach}
        style={{ stroke: d.colour, strokeWidth: d.width, strokeDasharray: d.dash, opacity: d.opacity }} />
      {d.label ? <text x={x} y={y - 4} textAnchor="middle" fontSize={12} data-edge-label={id} className="pointer-events-none fill-gray-500 stroke-white dark:fill-gray-400 dark:stroke-gray-800" strokeWidth={3} paintOrder="stroke">{d.label}</text> : null}
    </g>
  );
}

const nodeTypes = { card: Card, compact: Compact, phone: Compact };
const edgeTypes = { route: Route };

export function elements(spec: GraphSpec, at: Arrangement, t: Theme, marks: Marks = {}, pointed: string | null = null, click?: (id: string) => void) {
  const slotOf = new Map(spec.groups.map((g) => [g.id, g.slot]));
  const colour = (slot: number | null | undefined) => (slot === null || slot === undefined ? t.muted : t.palette[slot]);
  const kinds = new Map(spec.kinds.map((k) => [k.id, k]));
  const hide = new Set(marks.hidden);
  const nodes: Node<NodeData>[] = spec.nodes.map((n) => {
    const p = at.nodes[n.id];
    const own = marks.nodes?.[n.id] || [];
    return {
      id: n.id, type: at.shape, position: { x: p.x, y: p.y }, width: p.w, height: p.h, draggable: false, selectable: false,
      data: { ...n, colour: colour(slotOf.get(n.group)), marks: own, look: nodeLook(own, t), click },
    };
  });
  // the overlay and the faint kinds lie under the rest, so a click where they cross reaches the
  // link the reader sees
  const under = (e: GraphSpec['edges'][number]) => (e.overlay || e.faint ? 0 : 1);
  const shown = spec.edges.filter((e) => !hide.has(e.id));
  const says = (e: GraphSpec['edges'][number]) => e.always || !!marks.edges?.[e.id]?.some((m) => LABELLED.includes(m));
  // on a phone the labels on show are set clear of the nodes and of each other
  const spots: Record<string, number[]> = at.shape === 'phone' ? labelSpots(shown.filter(says), at) : {};
  const edges: Edge<EdgeData>[] = shown.sort((a, b) => under(a) - under(b)).map((e) => {
    const k = kinds.get(e.kind)!;
    const own = marks.edges?.[e.id] || [];
    const near = pointed === null ? null : e.source === pointed || e.target === pointed ? 'lit' : 'dim';
    const look = edgeLook(own, e.overlay || !!e.faint, near, { colour: colour(k.slot), dash: DASH[k.line] }, t);
    return {
      id: e.id, source: e.source, target: e.target, type: 'route', selectable: false, focusable: false,
      markerEnd: e.directed ? { type: MarkerType.ArrowClosed, color: look.colour, width: 18, height: 18, markerUnits: 'userSpaceOnUse' } : undefined,
      // how far from its line a click still reaches it: the quiet links less
      data: { points: at.edges[e.id], spot: (spots[e.id] || midOf(at.edges[e.id])) as Point, reach: under(e) ? 16 : 6, ...look, marks: own, label: says(e) ? e.label : undefined },
    };
  });
  return { nodes, edges };
}

// How the graph is fitted to its box. A wide one keeps its left margin for the zoom buttons, so
// they never cover a node; a narrow one has no buttons.
const ZOOM = { maxZoom: 1.25, minZoom: 0.2 };
const FIT = {
  wide: { ...ZOOM, padding: { left: '56px', top: '16px', right: '16px', bottom: '16px' } as const },
  narrow: { ...ZOOM, padding: '8px' as const },
};

export function FlowGraph({ id, spec, layout, marks, on }: RendererProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const flow = useRef<ReactFlowInstance<Node<NodeData>, Edge<EdgeData>> | null>(null);
  const [narrow, setNarrow] = useState(false);
  const [tone, setTone] = useState(theme);
  const [coarse, setCoarse] = useState(false);
  const [pointed, setPointed] = useState<string | null>(null);
  // the view's handlers through a ref, so the elements need not change when they do
  const hears = useRef<Handlers>(on);
  hears.current = on;
  const click = useCallback((n: string) => hears.current.node!(n), []);
  const variant = narrow ? 'narrow' : 'wide';
  const arrangement = (spec.layouts[layout] || spec.layouts[spec.layout.kind])[variant];
  const listens = Boolean(on.node);
  const { nodes, edges } = useMemo(
    () => elements(spec, arrangement, tone, marks, pointed, listens ? click : undefined),
    [spec, arrangement, tone, marks, pointed, listens, click],
  );
  const fit = useCallback(() => { void flow.current?.fitView(FIT[variant]); }, [variant]);

  useEffect(() => {
    const el = wrap.current!;
    setCoarse(matchMedia('(pointer: coarse)').matches);
    const resize = new ResizeObserver(() => { setNarrow(el.clientWidth < NARROW); requestAnimationFrame(fit); });
    resize.observe(el);
    const unwatch = onThemeChange(() => setTone(theme()));
    return () => { resize.disconnect(); unwatch(); };
  }, [fit]);
  // new nodes (a filter that drops some) fit the box again
  useEffect(() => { requestAnimationFrame(fit); }, [arrangement, spec.nodes.length, fit]);
  useEffect(() => {
    const el = wrap.current!;
    const drawn = edges.map((e) => e.id);
    const all = [...nodes.map((n) => [n.id, n.data.marks] as const), ...edges.map((e) => [e.id, e.data!.marks] as const)];
    const of = { nodes: new Set(nodes.map((n) => n.id)), edges: new Set(drawn) };
    const handle: GraphHandle = {
      library: 'xyflow', layout, variant,
      nodes: () => nodes.map((n) => n.id),
      edges: () => drawn,
      box: (n) => el.querySelector(`[data-graph-node="${CSS.escape(n)}"]`)!.getBoundingClientRect().toJSON(),
      marked: (m, which) => all.filter(([x, ms]) => ms.includes(m) && (!which || of[which].has(x))).map(([x]) => x).sort(),
      labelled: () => edges.filter((e) => e.data!.label).map((e) => e.id).sort(),
      edgePoint: (e) => {
        const [x, y] = midOf(edges.find((d) => d.id === e)!.data!.points);
        return flow.current!.flowToScreenPosition({ x, y });
      },
      empty: () => {
        const r = el.querySelector('.react-flow__pane')!.getBoundingClientRect();
        for (let y = r.top + 8; y < r.bottom; y += 12) {
          for (let x = r.left + 8; x < r.right; x += 12) {
            if (document.elementFromPoint(x, y)?.classList.contains('react-flow__pane')) return { x, y };
          }
        }
        throw new Error(`no empty point in graph ${id}`);
      },
      zoom: () => flow.current!.getZoom(),
    };
    window.__graphs = { ...window.__graphs, [id]: handle };
  }, [id, nodes, edges, layout, variant]);

  return (
    <div ref={wrap} className="h-full w-full" data-graph-variant={variant} onFocus={(e) => setPointed((e.target as HTMLElement).dataset.graphNode ?? null)} onBlur={() => setPointed(null)}>
      {/* a new arrangement is a new view: remounting lets fitView measure the nodes it will show */}
      <ReactFlow key={`${layout}-${variant}`} nodes={nodes} edges={edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes}
        onInit={(i) => { flow.current = i; fit(); wrap.current!.closest('[data-graph]')!.setAttribute('data-synced', 'true'); }}
        fitView fitViewOptions={FIT[variant]}
        onNodeMouseEnter={(_, n) => setPointed(n.id)} onNodeMouseLeave={() => setPointed(null)}
        onEdgeClick={(_, e) => hears.current.edge?.(e.id)} onPaneClick={() => hears.current.background?.()}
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
