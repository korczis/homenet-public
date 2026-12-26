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
import { useEffect, useMemo, useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from 'react';
import { around, folded } from '../../src/lib/graph-preset.mjs';
import { ownHeight } from '../../src/lib/graph-view.mjs';
import { Button, ButtonLink } from '../ui/Button';
import { Bi, BiInline, bit } from '../ui/Bi';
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
  // where the labels stand, when the arrangement kept room for them
  spots?: Record<string, Point>;
};
export type GraphNode = {
  id: string; label: string; group: string; sub: string; href?: string; size: number; virtual: boolean; icon: string; badges: string[];
  // the whole name, when the label shortens it
  whole?: string;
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
  key?: 'groups';
  // `mid` is for a box in which the names of `wide` could not be read; `narrow`, a phone's, may be
  // left out when the view walks (Graph's `walk` computes it)
  layouts: Record<string, { wide: Arrangement; mid?: Arrangement; narrow: Arrangement }>;
};
// What a view lights, by id: a node's marks (route, hit, selected, stopped, lost, choke, broken,
// faded, silent) and an edge's (route, hit, cut, labelled, faded, silent); hidden edges are not
// drawn at all.
export type Marks = { nodes?: Record<string, string[]>; edges?: Record<string, string[]>; hidden?: string[] };
export type Handlers = { node?: (id: string) => void; edge?: (id: string) => void; background?: () => void };
// `one`: in a box as narrow as a phone's only the links of this node are drawn, and a tap on
// another calls `pick` (only a node without a page does, with `links`). `own`: the box is as tall as
// the drawing, so only its width picks the arrangement.
export type RendererProps = { id: string; spec: GraphSpec; layout: string; marks: Marks; on: Handlers; one?: string; pick: (id: string) => void; links?: boolean; own?: boolean };

// The renderers, by name: the only place a graph library is chosen.
export const RENDERERS: Record<string, () => Promise<ComponentType<RendererProps>>> = {
  cytoscape: () => import('./cytoscape/CytoscapeGraph.client').then((m) => m.CytoscapeGraph),
};

// What the colours and lines mean, from the spec: the groups when it asks for them, the kinds of
// link and the tailnet badge.
const DASH = { solid: '', dashed: '6 4', dotted: '2 4' };
export function Legend({ spec }: { spec: GraphSpec }) {
  const [palette, setPalette] = useState<string[]>([]);
  useEffect(() => {
    setPalette(theme().palette);
    return onThemeChange(() => setPalette(theme().palette));
  }, []);
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-2 text-xs text-gray-600 dark:text-gray-400" data-graph-legend>
      {spec.key === 'groups' ? spec.groups.map((g) => (
        <li key={`group ${g.id}`} className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full border-2" style={{ borderColor: (g.slot !== null && palette[g.slot]) || 'currentColor' }} aria-hidden="true" />{g.label}
        </li>
      )) : null}
      {spec.kinds.map((k) => (
        <li key={k.id} className="inline-flex items-center gap-1.5">
          <svg width="22" height="6" aria-hidden="true"><line x1="0" y1="3" x2="22" y2="3" strokeWidth="2.5" strokeDasharray={DASH[k.line]} stroke={(k.slot !== null && palette[k.slot]) || 'currentColor'} /></svg>
          {k.label}
        </li>
      ))}
      {spec.nodes.some((n) => n.badges.includes('tailnet'))
        ? <li className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-green-500" aria-hidden="true" /><BiInline cs="v tailnetu" en="on the tailnet" /></li> : null}
    </ul>
  );
}

// In a frame as narrow as a phone's the box grows to the rows of the narrow arrangement, so the
// names are drawn unscaled and the page, not the graph, scrolls (the frame does when maximized).
const PHONE_BOX = '@max-[42.5rem]:h-auto @max-[42.5rem]:max-h-none @max-[42.5rem]:min-h-0 @max-[42.5rem]:aspect-auto [.viz-max_&]:overflow-y-auto';

// A graph that brings its own height: its box is as tall as the arrangement its width picks, unless
// maximized. The browser decides it as graph-view.mjs variantOf does (narrower than `from`, the middle
// one), so nothing on the page moves when the graph is drawn.
const OWN = 'h-auto';
const OWN_ROWS = 'h-(--graph-own) min-h-36 flex-none [.viz-max_&]:h-auto [.viz-max_&]:flex-1';

// How far from the viewport a graph starts to load, so it is drawn by the time it is seen.
const NEAR = '400px 0px';

const NONE: Marks = {};
const QUIET: Handlers = {};

export function Graph({ id, title, label, spec, layouts, layout: held, renderer = 'cytoscape', height = 'h-[30rem]', controls, marks = NONE, on = QUIET, one, walk = false, fold = false, own = false, children }: {
  id: string; title: string; label: string; spec: GraphSpec;
  // the reader's choice of arrangement ([value, label]); or `layout`, when the view holds it
  layouts?: [string, string][]; layout?: string;
  renderer?: string; height?: string; controls?: ReactNode; marks?: Marks; on?: Handlers; children?: ReactNode;
  // a graph with too many links for a phone: there it shows one node's at a time, first this one's
  // (then the reader's choice, kept in the address as ?of=)
  one?: string;
  // and only the nodes it is linked to, so a tap walks the graph from node to node
  walk?: boolean;
  // or, round a node with a crowd of neighbours: one node for each kind of relation, and the kind the
  // reader opens (?of= again) shows its neighbours, each a link to its page
  fold?: boolean;
  // the box is as tall as the graph, not `height`
  own?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const fallback = { [id]: spec.layout.kind };
  const [chosen, setChosen] = useState(spec.layout.kind);
  const [Renderer, setRenderer] = useState<ComponentType<RendererProps> | null>(null);
  const [failed, setFailed] = useState(false);
  const shown = useRef(() => {});
  const first = fold ? '' : one;
  const [of, setOf] = useState(first);
  useEffect(() => {
    const asked = getState(fallback)[id];
    if (layouts?.some(([v]) => v === asked)) setChosen(asked);
    if (first !== undefined) setOf(getState({ of: first }).of);
    let leave = () => {};
    // settled once the graph is drawn, has failed, turns out to be further down the page, or left
    track(new Promise<void>((settle) => {
      shown.current = settle;
      const near = new IntersectionObserver((seen) => {
        if (!seen.some((s) => s.isIntersecting)) return settle();
        near.disconnect();
        return RENDERERS[renderer]().then((r) => setRenderer(() => r), (e) => { console.error(e); setFailed(true); });
      }, { rootMargin: NEAR });
      near.observe(box.current!);
      leave = () => { near.disconnect(); settle(); };
    }));
    return () => leave();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // the renderer's own effects have run by now, so the graph (or the list instead) is on the page
  useEffect(() => { if (Renderer || failed) shown.current(); }, [Renderer, failed]);
  const choose = (v: string) => { setChosen(v); setState({ [id]: v }, fallback); };
  const layout = held ?? chosen;
  // a filter may have dropped the chosen node: then the first one is back
  const picked = !fold && spec.nodes.some((n) => n.id === of) ? of : one;
  const open = spec.kinds.find((k) => k.id === of);
  const drawn = useMemo(() => {
    if (fold) return folded(spec, one!, open?.id) as GraphSpec;
    const at = spec.layouts[layout] || spec.layouts[spec.layout.kind];
    return walk ? { ...spec, layouts: { [layout]: { ...at, narrow: around(spec, picked!) as Arrangement } } } : spec;
  }, [spec, layout, walk, picked, fold, one, open]);
  const at = drawn.layouts[layout] || drawn.layouts[drawn.layout.kind];
  const pick = (n: string) => { setOf(n); setState({ of: n }, { of: first! }); };
  const node = (n: string) => spec.nodes.find((x) => x.id === n)!;
  const name = (n: string) => node(n).whole ?? node(n).label;
  return (
    <Frame id={id} title={title} label={label} height={`${own ? OWN : height} ${PHONE_BOX}`} boxRef={box}
      boxProps={{ 'data-graph': renderer, 'data-layout': layout }}
      controls={<>
        {layouts && <Select id={`${id}-layout`} label={bit('Rozložení', 'Layout')} options={layouts} value={layout} onChange={choose} />}
        {controls}
      </>}>
      {failed && <p role="alert" className="mb-3 text-base text-gray-900 sm:text-sm dark:text-white" data-graph-error><Bi cs="Kresbu se nepodařilo načíst. Její uzly a spoje jsou vypsané níže; obnovte stránku a zkuste to znovu." en="The drawing could not be loaded. Its nodes and links are listed here; reload the page to try again." /></p>}
      {/* The graph's text alternative (nodes and edges). A <figure>, so the bilingual gate sets it
          aside as the graph's own derived text, not prose to translate (see src/lib/bilingual.mjs). */}
      <figure className="contents">
        <div className={failed ? 'max-h-80 overflow-y-auto text-base text-gray-600 sm:text-sm dark:text-gray-400' : 'sr-only'} tabIndex={failed ? 0 : undefined} data-graph-text>
          <ul>{spec.nodes.map((n) => <li key={n.id}>{n.href ? <a href={n.href}>{name(n.id)}</a> : name(n.id)}, {n.sub}</li>)}</ul>
          <ul>{spec.edges.map((e) => <li key={e.id}>{name(e.source)} to {name(e.target)}: {e.label || e.kind}</li>)}</ul>
          {children}
        </div>
      </figure>
      <div className={failed ? 'hidden' : 'flex h-full flex-col'}>
        {picked && (
          <div className="hidden flex-wrap items-center justify-between gap-2 pb-4 text-base text-gray-600 @max-[42.5rem]:flex dark:text-gray-400" data-graph-one={picked}>
            {fold ? <>
              <p aria-live="polite"><strong className="text-gray-900 dark:text-white">{name(picked)}</strong>{open ? `: ${open.label}.` : <BiInline cs={` má ${spec.edges.length} vztahů v ${spec.kinds.length} druzích. Klepnutím na druh zobrazíte jeho obsah.`} en={` has ${spec.edges.length} relations of ${spec.kinds.length} kinds. Tap one to see what it holds.`} />}</p>
              <Select id={`${id}-of`} label={{ cs: 'Zobrazit', en: 'Show' }} options={[['', bit('Všechny druhy vztahů', 'Every kind of relation')], ...spec.kinds.map((k): [string, string] => [k.id, k.label])]} value={open?.id ?? ''} onChange={pick} />
            </> : <>
              <p aria-live="polite">
                <span lang="cs">Spoje uzlu <strong className="text-gray-900 dark:text-white">{name(picked)}</strong>: {spec.edges.filter((e) => e.source === picked || e.target === picked).length}. Klepnutím na jiný uzel zobrazíte jeho spoje.</span>{' '}
                <span lang="en" className="text-gray-500 dark:text-gray-400">Links of <strong className="text-gray-900 dark:text-white">{name(picked)}</strong>: {spec.edges.filter((e) => e.source === picked || e.target === picked).length}. Tap another node to see its links.</span>
              </p>
              {walk && <Select id={`${id}-of`} label={{ cs: 'Zobrazit', en: 'Show' }} options={spec.nodes.map((n): [string, string] => [n.id, name(n.id)])} value={picked} onChange={pick} />}
              {on.node ? <Button variant="alternative" onClick={() => on.node!(picked)}><span lang="cs">Podrobnosti o {name(picked)}</span>{' '}<span lang="en">Details of {name(picked)}</span></Button>
                : <ButtonLink variant="alternative" href={node(picked).href!}><span lang="cs">Otevřít {name(picked)}</span>{' '}<span lang="en">Open {name(picked)}</span></ButtonLink>}
            </>}
          </div>
        )}
        <div className={`${own ? OWN_ROWS : 'min-h-0 flex-1'} @max-[42.5rem]:h-(--graph-rows) @max-[42.5rem]:flex-none`} style={{ '--graph-rows': `${at.narrow.height + 4}px`, '--graph-own': ownHeight(at) } as CSSProperties}>{Renderer && <Renderer id={id} spec={drawn} layout={layout} marks={marks} on={on} one={picked} pick={fold ? (n) => pick(n.replace(/^all /, '')) : pick} links={fold} own={own} />}</div>
        <Legend spec={spec} />
      </div>
    </Frame>
  );
}
