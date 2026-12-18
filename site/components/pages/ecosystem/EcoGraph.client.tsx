'use client';
// The relation graph of the Ecosystem page: homenet in the middle, the repositories it
// touches around it and the rest as a frame, each at its side (ringLayout in src/lib/model.mjs,
// framed in graph-preset.mjs) and with its whole name,
// drawn by the viz layer's graph component. The relation filter keeps its kinds in the address
// (?rel=); a click on a repository scrolls to its card and lights it up for a moment (a Ctrl or
// middle click opens the repository's page). A phone shows one repository at a time and those it relates to,
// homenet first: a tap or the Show select goes on to another, and a button leads to its card. All of
// them in one phone's column would run most lines behind a repository they do not join.
import { useEffect, useMemo, useState } from 'react';
import { ringLayout } from '../../../src/lib/model.mjs';
import { ecoSpec } from '../../../src/lib/graph-spec.mjs';
import { framed, levels, TIGHT } from '../../../src/lib/graph-preset.mjs';
import { Checkbox } from '../../viz/Controls';
import { Graph, type GraphSpec } from '../../viz/Graph.client';
import { getState, setState } from '../../viz/url-state.client';

export type EcoNode = { name: string; degree: number; center: boolean; supervised: boolean; file: string };
export type EcoEdge = { from: string; to: string; kind: string };

// The graph for the kinds of relation that are shown: `hub`, and every repository one of those
// relations touches, on its rings.
export function shownSpec(nodes: EcoNode[], edges: EcoEdge[], hub: string, all: string[], kinds: string[]) {
  const shown = edges.filter((e) => kinds.includes(e.kind));
  const used = new Set([hub, ...shown.flatMap((e) => [e.from, e.to])]);
  const kept = nodes.filter((n) => used.has(n.name));
  const names = kept.map((n) => n.name);
  const centres = ringLayout(names, shown, hub) as Record<string, { x: number; y: number }>;
  const spec = ecoSpec({ nodes: kept, edges: shown, kinds: all });
  const ranks = levels(names, spec.edges, hub);
  // a phone walks from repository to repository, so its arrangement is the graph component's
  return { ...spec, layouts: { preset: { wide: framed(spec, centres, ranks), mid: framed(spec, centres, ranks, TIGHT) } } } as unknown as GraphSpec;
}

const RING = ['ring-4', 'ring-primary-300'];

export function EcoGraph({ center, nodes, edges, kinds, label }: {
  center: string; nodes: EcoNode[]; edges: EcoEdge[]; kinds: { key: string; value: number }[]; label: string;
}) {
  const all = kinds.map((k) => k.key);
  // a data set without the centre has its first repository in the middle
  const hub = nodes.some((n) => n.name === center) ? center : nodes[0].name;
  const [rel, setRel] = useState(all);
  useEffect(() => {
    setRel(getState({ rel: all }).rel.filter((k) => all.includes(k)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const spec = useMemo(() => shownSpec(nodes, edges, hub, all, rel), [nodes, edges, hub, rel.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const on = {
    node: (id: string) => {
      const card = document.getElementById(`repo-${id.replace(/[^A-Za-z0-9-]/g, '-')}`)!;
      card.scrollIntoView({ block: 'center' });
      card.classList.add(...RING);
      setTimeout(() => card.classList.remove(...RING), 1500);
    },
  };
  const toggle = (key: string, on: boolean) => {
    const next = all.filter((k) => (k === key ? on : rel.includes(k)));
    setRel(next);
    setState({ rel: next }, { rel: all });
  };
  const controls = (
    <div id="relation-filter" className="flex flex-wrap gap-3">
      {kinds.map((k) => (
        <Checkbox key={k.key} name="relation" value={k.key} text={`${k.key} (${k.value})`} checked={rel.includes(k.key)}
          onChange={(v) => toggle(k.key, v)} />
      ))}
    </div>
  );
  return <Graph id="eco-graph" title="Related projects" label={label} height="h-[60rem] min-[81rem]:h-[54rem]" controls={controls} spec={spec} layout="preset" on={on} one={hub} walk />;
}
