'use client';
// The relation graph of the Ecosystem page: homenet in the middle, the repositories it
// touches around it and the rest as a frame, each at its side (ringLayout in src/lib/model.mjs,
// framed in graph-preset.mjs) and with its whole name,
// drawn by the viz layer's graph component. The relation filter keeps its kinds in the address
// (?rel=); a click on a repository scrolls to its card and lights it up for a moment (a Ctrl or
// middle click opens the repository's page). A phone shows the relations of one repository at a
// time, homenet's first; a tap shows another's, and a button leads to its card.
import { useEffect, useMemo, useState } from 'react';
import { ringLayout } from '../../../src/lib/model.mjs';
import { ecoSpec } from '../../../src/lib/graph-spec.mjs';
import { framed, levels, withPreset } from '../../../src/lib/graph-preset.mjs';
import { Checkbox } from '../../viz/Controls';
import { Graph, type GraphSpec } from '../../viz/Graph.client';
import { getState, setState } from '../../viz/url-state.client';

export type EcoNode = { name: string; degree: number; center: boolean; supervised: boolean; file: string };
export type EcoEdge = { from: string; to: string; kind: string };

// The graph for the kinds of relation that are shown: the centre, and every repository one of
// those relations touches, on its rings.
export function shownSpec(nodes: EcoNode[], edges: EcoEdge[], center: string, all: string[], kinds: string[]) {
  const shown = edges.filter((e) => kinds.includes(e.kind));
  const used = new Set([center, ...shown.flatMap((e) => [e.from, e.to])]);
  const kept = nodes.filter((n) => used.has(n.name));
  // the rings start at the centre; a data set without it starts at its first repository
  const hub = kept.find((n) => n.name === center) ?? kept[0];
  const centres = (hub ? ringLayout(kept.map((n) => n.name), shown, hub.name) : {}) as Record<string, { x: number; y: number }>;
  const spec = ecoSpec({ nodes: kept, edges: shown, kinds: all });
  const ranks = levels(kept.map((n) => n.name), spec.edges, hub?.name);
  return withPreset(spec, centres, ranks, { wide: hub && framed(spec, centres, ranks) }) as GraphSpec;
}

const RING = ['ring-4', 'ring-primary-300'];

export function EcoGraph({ center, nodes, edges, kinds, label }: {
  center: string; nodes: EcoNode[]; edges: EcoEdge[]; kinds: { key: string; value: number }[]; label: string;
}) {
  const all = kinds.map((k) => k.key);
  const [rel, setRel] = useState(all);
  useEffect(() => {
    setRel(getState({ rel: all }).rel.filter((k) => all.includes(k)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const spec = useMemo(() => shownSpec(nodes, edges, center, all, rel), [nodes, edges, center, rel.join()]); // eslint-disable-line react-hooks/exhaustive-deps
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
  return <Graph id="eco-graph" title="Related projects" label={label} height="h-[32rem] lg:h-[54rem]" controls={controls} spec={spec} layout="preset" on={on} one={spec.nodes.some((n) => n.id === center) ? center : undefined} />;
}
