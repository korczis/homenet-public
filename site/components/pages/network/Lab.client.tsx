'use client';
// The topology lab of the Network page: the graph (the tree from the internet down, the tailnet
// overlay in a column to the right, a green ring on every tailnet machine), the kind filter, the
// layout, the node panel, the algoglyph shortest paths lit on the graph, and the what-if (stop a
// machine, cut a link) recomputed in the browser. Its whole view lives in the address.
import type cytoscape from 'cytoscape';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { shortestPath } from '../../../src/lib/model.mjs';
import { Checkbox, Select } from '../../viz/Controls';
import { Frame } from '../../viz/Frame.client';
import { layoutFor } from '../../viz/graph';
import { getState, setState } from '../../viz/url-state.client';
import { useGraph } from '../../viz/use-graph.client';
import { NodePanel, type PanelHost } from './NodePanel.client';
import { RouteCard, type AlgoRoute, type RouteResult } from './RouteCard.client';
import { WhatIf } from './WhatIf.client';
import { impact, linkId, remaining, type Link, type Removed } from '../../sections/what-if';

type View = {
  kinds: string[]; layout: string; node: string; from: string; to: string;
  cut: string[]; stop: string[]; tool: string;
};

export const LAYOUTS: [string, string][] = [['breadthfirst', 'tree'], ['concentric', 'rings'], ['cose', 'physics']];
const TOOLS: [string, string][] = [['inspect', 'Inspect'], ['stop', 'Stop a node'], ['cut', 'Cut a link']];
const HINT: Record<string, string> = {
  inspect: 'Click a node to open its panel; click the background to close it.',
  stop: 'Click a node to stop it, and again to start it.',
  cut: 'Click a link to cut it, and again to restore it.',
};
const uniq = (xs: string[]) => [...new Set(xs)].sort();

// The tree runs from the internet down through the wires and Wi-Fi. The tailnet is an overlay:
// its node, and the machines that reach home only through it, stand in a column to the right.
function arrange(cy: cytoscape.Core, layout: string, root?: string) {
  if (layout !== 'breadthfirst') { cy.layout(layoutFor(layout, root) as cytoscape.LayoutOptions).run(); return; }
  const overlay = cy.edges('.kind-tailnet');
  const hub = cy.nodes('.virtual').filter((n) => n.id() !== root);
  const away = cy.nodes().not(hub).filter((n: cytoscape.NodeSingular) => n.id() !== root && n.connectedEdges().not(overlay).empty());
  const tree = cy.elements().not(overlay).not(hub).not(away);
  tree.layout(layoutFor(layout, root) as cytoscape.LayoutOptions).run();
  const bb = tree.nodes().boundingBox();
  const mid = (bb.y1 + bb.y2) / 2;
  hub.forEach((n) => { n.position({ x: bb.x2 + 160, y: mid }); });
  away.forEach((n, i) => { n.position({ x: bb.x2 + 300, y: mid + (i - (away.length - 1) / 2) * 90 }); });
  cy.fit(undefined, 30);
}

// Light a path: its nodes and the edges between them that are drawn; returns how many of its
// steps have no drawn edge (hidden by the kind filter).
function light(cy: cytoscape.Core, path: string[]) {
  const on = cy.collection();
  let hidden = 0;
  path.forEach((id, i) => {
    on.merge(cy.getElementById(id));
    if (i === 0) return;
    const prev = path[i - 1];
    const edges = cy.edges().filter((e) => (e.source().id() === prev && e.target().id() === id)
      || (e.source().id() === id && e.target().id() === prev));
    if (edges.length) on.merge(edges); else hidden += 1;
  });
  on.addClass('route');
  cy.elements().not(on).addClass('off-route');
  return hidden;
}

export function Lab({ elements, root, label, files, linkFiles, hosts, links, resolvers, kinds, routes, version, algoglyph, intro }: {
  elements: object[]; root?: string; label: string; files: Record<string, string>; linkFiles: Record<string, string>;
  hosts: PanelHost[]; links: Link[]; resolvers: string[];
  kinds: { kind: string; text: string; cost: number; links: number }[];
  routes: AlgoRoute[]; version: string | null; algoglyph: string; intro: ReactNode;
}) {
  const all = kinds.map((k) => k.kind);
  const names = Object.keys(files);
  const ids = links.map(linkId);
  const sources = uniq(routes.map((r) => r.from));
  const targets = uniq(routes.map((r) => r.to));
  const defaults: View = { kinds: all, layout: 'breadthfirst', node: '', from: '', to: targets[0] || '', cut: [], stop: [], tool: 'inspect' };
  const [view, setView] = useState(defaults);
  const [loaded, setLoaded] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const cy = useGraph(box, elements as cytoscape.ElementDefinition[], { name: 'null' });
  const shape = useRef('');

  useEffect(() => {
    const s = getState(defaults);
    setView({
      kinds: s.kinds.filter((k) => all.includes(k)),
      layout: LAYOUTS.some(([v]) => v === s.layout) ? s.layout : defaults.layout,
      node: names.includes(s.node) ? s.node : '',
      from: sources.includes(s.from) ? s.from : '',
      to: targets.includes(s.to) ? s.to : defaults.to,
      cut: s.cut.filter((c) => ids.includes(c)),
      stop: s.stop.filter((n) => names.includes(n)),
      tool: TOOLS.some(([v]) => v === s.tool) ? s.tool : defaults.tool,
    });
    setLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const update = (patch: Partial<View>) => {
    setView((v) => ({ ...v, ...patch }));
    setState(patch as Record<string, string | string[]>, defaults);
  };
  const toggle = (list: string[], x: string) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
  const removed: Removed = { cut: view.cut, stop: view.stop };
  const active = view.cut.length + view.stop.length > 0;
  const net = { hosts, links, resolvers };
  const result = impact(net, removed);
  const algo = view.from ? routes.find((r) => r.from === view.from && r.to === view.to) ?? null : null;
  const after = algo && active ? shortestPath({ links: remaining(links, removed) }, view.from, view.to) as { path: string[]; cost: number } | null : null;
  const lit = active ? after?.path : algo?.path;
  const [hidden, setHidden] = useState(0);
  const res: RouteResult = { from: view.from, to: view.to, algo, active, after, hidden };

  // Taps reach the latest view through a ref, so the handlers are bound once.
  const act = useRef<{ node: (id: string) => void; edge: (id: string) => void; background: () => void }>(null!);
  act.current = {
    node: (id) => (view.tool === 'stop' ? update({ stop: toggle(view.stop, id) }) : update({ node: id, from: '' })),
    edge: (id) => { if (view.tool === 'cut') update({ cut: toggle(view.cut, id) }); },
    background: () => update({ node: '' }),
  };
  useEffect(() => {
    if (!cy) return;
    cy.on('tap', 'node', (e) => act.current.node(e.target.id()));
    cy.on('tap', 'edge', (e) => act.current.edge(e.target.id()));
    cy.on('tap', (e) => { if (e.target === cy) act.current.background(); });
  }, [cy]);

  useEffect(() => {
    if (!cy || !loaded) return;
    const key = `${view.kinds.join(',')}|${view.layout}`;
    if (shape.current !== key) {
      shape.current = key;
      cy.batch(() => {
        cy.edges().remove();
        cy.add((elements as { data: { source?: string; kind?: string } }[]).filter((e) => e.data.source && view.kinds.includes(e.data.kind!)) as cytoscape.ElementDefinition[]);
      });
      arrange(cy, view.layout, root);
    }
    cy.elements().removeClass('faded labelled route off-route stopped cut lost');
    cy.nodes().unselect();
    for (const n of view.stop) cy.getElementById(n).addClass('stopped');
    cy.edges().filter((e) => view.cut.includes(e.id()) || view.stop.includes(e.source().id()) || view.stop.includes(e.target().id())).addClass('cut');
    for (const n of [...result.lostInternet, ...result.lostDns]) cy.getElementById(n).addClass('lost');
    setHidden(lit ? light(cy, lit) : 0);
    if (!lit && view.node) {
      const n = cy.getElementById(view.node);
      n.select();
      n.connectedEdges().addClass('labelled');
      cy.elements().not(n.closedNeighborhood()).addClass('faded');
    }
    box.current!.dataset.synced = 'true';
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cy, loaded, view, lit?.join(' ')]);

  const controls = (
    <>
      <div id="kind-filter" role="group" aria-label="Link kinds" className="flex flex-wrap gap-3">
        {kinds.map((k) => (
          <Checkbox key={k.kind} name="kind" value={k.kind} text={`${k.kind} (${k.links})`} checked={view.kinds.includes(k.kind)}
            onChange={(on) => update({ kinds: all.filter((x) => (x === k.kind ? on : view.kinds.includes(x))) })} />
        ))}
      </div>
      <Select id="layout" label="Layout" options={LAYOUTS} value={view.layout} onChange={(layout) => update({ layout })} />
      <div id="tool" role="group" aria-label="What a click does" className="inline-flex rounded-md shadow-xs">
        {TOOLS.map(([v, t], i) => (
          <button key={v} type="button" data-tool={v} aria-pressed={view.tool === v} onClick={() => update({ tool: v })}
            className={`border border-gray-200 px-3 py-2 text-sm font-medium focus:z-10 focus:ring-2 focus:ring-primary-700 dark:border-gray-600 ${i === 0 ? 'rounded-s-lg' : ''} ${i === TOOLS.length - 1 ? 'rounded-e-lg' : ''} ${view.tool === v ? 'bg-primary-700 text-white dark:bg-primary-600' : 'bg-white text-gray-900 hover:bg-gray-100 hover:text-primary-700 dark:bg-gray-800 dark:text-white dark:hover:bg-gray-700'}`}>
            {t}
          </button>
        ))}
      </div>
    </>
  );
  const host = hosts.find((h) => h.name === view.node);
  return (
    <>
      <Frame id="topology" title="Topology" label={label} height="h-[26rem] sm:h-[34rem]" boxRef={box} controls={controls}>
        <ul className="sr-only">{Object.entries(files).map(([n, f]) => <li key={n}><a href={f}>{n}</a></li>)}</ul>
      </Frame>
      <p id="tool-hint" className="-mt-2 text-sm text-gray-500 dark:text-gray-400">{HINT[view.tool]} Ctrl + wheel zooms; the maximize button fills the screen and Escape restores it.</p>
      <div className={`grid grid-cols-1 gap-4 ${routes.length ? 'lg:grid-cols-2' : ''}`}>
        <NodePanel name={view.node} host={host} links={links} files={files} stopped={view.stop} cut={view.cut}
          onNode={(id) => update({ node: id, from: '' })}
          onStop={(id) => update({ stop: toggle(view.stop, id) })}
          onCut={(id) => update({ cut: toggle(view.cut, id) })} />
        {routes.length ? (
          <RouteCard intro={intro} sources={sources} targets={targets} result={res} version={version} algoglyph={algoglyph}
            onFrom={(from) => update({ from, node: '' })} onTo={(to) => update({ to, node: '' })} />
        ) : null}
      </div>
      <WhatIf impact={result} removed={removed} names={names} links={links} files={files} linkFiles={linkFiles}
        onStop={(id) => update({ stop: toggle(view.stop, id) })}
        onCut={(id) => update({ cut: toggle(view.cut, id) })}
        onReset={() => update({ cut: [], stop: [] })} />
    </>
  );
}
