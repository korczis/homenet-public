'use client';
// The relation graph of the Ecosystem page: homenet in the middle, every related repository on a
// ring by its distance from it (ringLayout in src/lib/model.mjs), drawn by Cytoscape through the
// shared graph layer. The relation filter keeps its kinds in the address (?rel=); a click on a
// repository scrolls to its card and lights it up for a moment.
import { useEffect, useRef, useState } from 'react';
import { ringLayout } from '../../../src/lib/model.mjs';
import { Checkbox } from '../../viz/Controls';
import { Frame } from '../../viz/Frame.client';
import { getState, setState } from '../../viz/url-state.client';
import { useGraph } from '../../viz/use-graph.client';

export type EcoNode = { name: string; degree: number; center: boolean; supervised: boolean; file?: string };
export type EcoEdge = { from: string; to: string; kind: string };

// The elements for the kinds of relation that are shown: the centre, and every repository one of
// those relations touches. A 'links to' edge is drawn faint: it is a mention, not a dependency.
function elements(nodes: EcoNode[], edges: EcoEdge[], center: string, kinds: string[]) {
  const shown = edges.filter((e) => kinds.includes(e.kind));
  const used = new Set([center, ...shown.flatMap((e) => [e.from, e.to])]);
  const kept = nodes.filter((n) => used.has(n.name));
  return {
    names: kept.map((n) => n.name),
    shown,
    elements: [
      ...kept.map((n) => ({
        data: { id: n.name, label: n.name, degree: n.degree },
        classes: n.center ? 'center' : (n.supervised ? '' : 'role-workstation'),
      })),
      ...shown.map((e) => ({
        data: { id: `${e.from}->${e.to}:${e.kind}`, source: e.from, target: e.to, kind: e.kind },
        classes: e.kind === 'links to' ? 'directed silent' : 'directed',
      })),
    ],
  };
}

const RING = ['ring-4', 'ring-primary-300'];

export function EcoGraph({ center, nodes, edges, kinds, label }: {
  center: string; nodes: EcoNode[]; edges: EcoEdge[]; kinds: { key: string; value: number }[]; label: string;
}) {
  const all = kinds.map((k) => k.key);
  const [rel, setRel] = useState(all);
  const box = useRef<HTMLDivElement>(null);
  const cy = useGraph(box, [], { name: 'preset' });
  useEffect(() => {
    setRel(getState({ rel: all }).rel.filter((k) => all.includes(k)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!cy) return;
    const g = elements(nodes, edges, center, rel);
    cy.elements().remove();
    cy.add(g.elements);
    const pos = ringLayout(g.names, g.shown, center) as Record<string, { x: number; y: number }>;
    cy.layout({ name: 'preset', positions: (n: { id: () => string }) => pos[n.id()], fit: true, padding: 40, animate: false } as never).run();
  }, [cy, rel, nodes, edges, center]);
  useEffect(() => {
    if (!cy) return;
    cy.on('tap', 'node', (e) => {
      const card = document.getElementById(`repo-${e.target.id().replace(/[^A-Za-z0-9-]/g, '-')}`)!;
      card.scrollIntoView({ block: 'center' });
      card.classList.add(...RING);
      setTimeout(() => card.classList.remove(...RING), 1500);
    });
  }, [cy]);
  const toggle = (key: string, on: boolean) => {
    const next = all.filter((k) => (k === key ? on : rel.includes(k)));
    setRel(next);
    setState({ rel: next }, { rel: all });
  };
  const controls = (
    <div id="relation-filter" className="flex flex-wrap gap-3">
      {kinds.map((k) => (
        <Checkbox key={k.key} name="relation" value={k.key} text={`${k.key} (${k.value})`} checked={rel.includes(k.key)}
          onChange={(on) => toggle(k.key, on)} />
      ))}
    </div>
  );
  return (
    <Frame id="eco-graph" title="Related projects" label={label} height="h-[32rem]" boxRef={box} controls={controls}>
      <ul className="sr-only">
        {nodes.map((n) => <li key={n.name}>{n.file ? <a href={n.file}>{n.name}</a> : n.name}</li>)}
        {edges.map((e) => <li key={`${e.from}->${e.to}:${e.kind}`}>{e.from} {e.kind} {e.to}</li>)}
      </ul>
    </Frame>
  );
}
