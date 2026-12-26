'use client';
// The topology lab of the Network page: the graph (the tree from the internet, the machines
// only the tailnet joins under it, a green dot on every tailnet machine), the kind filter, the
// layout, the node panel, the algoglyph shortest paths lit on the graph, and the what-if (stop a
// machine, cut a link) recomputed in the browser. Its whole view lives in the address. The graph
// is drawn by the viz layer's graph component from a GraphSpec; this view only says what to
// mark, which links to hide and what a click does.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { shortestPath } from '../../../src/lib/model.mjs';
import { ButtonGroup } from '../../ui/ButtonGroup.client';
import { Bi } from '../../ui/Bi';
import { Checkbox, Select } from '../../viz/Controls';
import { Graph, type GraphSpec, type Marks } from '../../viz/Graph.client';
import { getState, setState } from '../../viz/url-state.client';
import { NodePanel, type PanelHost } from './NodePanel.client';
import { RouteCard, type AlgoRoute, type RouteResult } from './RouteCard.client';
import { WhatIf } from './WhatIf.client';
import { impact, linkId, remaining, type Link, type Removed } from '../../sections/what-if';

type View = {
  kinds: string[]; layout: string; node: string; from: string; to: string;
  cut: string[]; stop: string[]; tool: string;
};

// The layouts by the names the address has always used, each with the arrangement it draws.
export const LAYOUTS: [string, string][] = [['breadthfirst', 'tree'], ['concentric', 'rings'], ['cose', 'physics']];
const ARRANGEMENT: Record<string, string> = { breadthfirst: 'tree', concentric: 'rings', cose: 'force' };
const TOOLS: [string, string][] = [['inspect', 'Inspect'], ['stop', 'Stop a node'], ['cut', 'Cut a link']];
const HINT: Record<string, string> = {
  inspect: 'Click a node to open its panel; click the background to close it.',
  stop: 'Click a node to stop it, and again to start it.',
  cut: 'Click a link to cut it, and again to restore it.',
};
const HINT_CS: Record<string, string> = {
  inspect: 'Klikni na uzel a otevři jeho panel; klikni do pozadí a zavři ho.',
  stop: 'Klikni na uzel a zastav ho, a znovu a spusť ho.',
  cut: 'Klikni na spoj a přeruš ho, a znovu a obnov ho.',
};
const uniq = (xs: string[]) => [...new Set(xs)].sort();

type Edge = GraphSpec['edges'][number];

// What the graph marks for a view: stopped machines, cut links and the machines that lost the
// internet or DNS; then a lit path (every other node and link off the route), or else the chosen
// machine (its links labelled, everything beyond its neighbours faded). Returns the marks and
// how many steps of the path have no drawn link (hidden by the kind filter).
export function marksOf(spec: GraphSpec, view: View, lost: string[], lit?: string[]) {
  const nodes: Record<string, string[]> = {};
  const edges: Record<string, string[]> = {};
  const add = (to: Record<string, string[]>, id: string, mark: string) => { (to[id] ||= []).push(mark); };
  const drawn = spec.edges.filter((e) => view.kinds.includes(e.kind));
  const touches = (e: Edge, n: string) => e.source === n || e.target === n;
  for (const n of view.stop) add(nodes, n, 'stopped');
  for (const e of drawn) if (view.cut.includes(e.id) || view.stop.some((n) => touches(e, n))) add(edges, e.id, 'cut');
  for (const n of lost) add(nodes, n, 'lost');
  let hidden = 0;
  if (lit) {
    const on = new Set(lit);
    lit.forEach((n, i) => {
      if (!i) return;
      const step = drawn.filter((e) => touches(e, n) && touches(e, lit[i - 1]));
      if (!step.length) hidden += 1;
      for (const e of step) on.add(e.id);
    });
    for (const n of spec.nodes) add(nodes, n.id, on.has(n.id) ? 'route' : 'off-route');
    for (const e of drawn) add(edges, e.id, on.has(e.id) ? 'route' : 'off-route');
  } else if (view.node) {
    const near = new Set([view.node, ...drawn.filter((e) => touches(e, view.node)).flatMap((e) => [e.source, e.target])]);
    add(nodes, view.node, 'selected');
    for (const n of spec.nodes) if (!near.has(n.id)) add(nodes, n.id, 'faded');
    for (const e of drawn) add(edges, e.id, touches(e, view.node) ? 'labelled' : 'faded');
  }
  const marks: Marks = { nodes, edges, hidden: spec.edges.filter((e) => !view.kinds.includes(e.kind)).map((e) => e.id) };
  return { marks, hidden };
}

export function Lab({ spec, label, files, linkFiles, hosts, links, resolvers, kinds, routes, version, algoglyph, intro }: {
  spec: GraphSpec; label: string; files: Record<string, string>; linkFiles: Record<string, string>;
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
  const lost = [...result.lostInternet, ...result.lostDns];
  const { marks, hidden } = useMemo(() => marksOf(spec, view, lost, lit), [spec, view, lost.join(), lit?.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const res: RouteResult = { from: view.from, to: view.to, algo, active, after, hidden };

  // what a click on the graph does, by the tool in hand
  const on = {
    node: (id: string) => (view.tool === 'stop' ? update({ stop: toggle(view.stop, id) }) : update({ node: id, from: '' })),
    edge: (id: string) => { if (view.tool === 'cut') update({ cut: toggle(view.cut, id) }); },
    background: () => update({ node: '' }),
  };

  const controls = (
    <>
      <div id="kind-filter" role="group" aria-label="Link kinds" className="flex flex-wrap gap-3">
        {kinds.map((k) => (
          <Checkbox key={k.kind} name="kind" value={k.kind} text={`${k.kind} (${k.links})`} checked={view.kinds.includes(k.kind)}
            onChange={(on) => update({ kinds: all.filter((x) => (x === k.kind ? on : view.kinds.includes(x))) })} />
        ))}
      </div>
      <Select id="layout" label="Layout" options={LAYOUTS} value={view.layout} onChange={(layout) => update({ layout })} />
      <ButtonGroup id="tool" label="What a click does" value={view.tool} onChange={(tool) => update({ tool })}
        items={TOOLS.map(([v, t]) => ({ value: v, text: t, attrs: { 'data-tool': v } }))} />
    </>
  );
  const host = hosts.find((h) => h.name === view.node);
  return (
    <>
      <Graph id="topology" title="Topology" label={label} own controls={controls}
        spec={spec} layout={ARRANGEMENT[view.layout]} marks={marks} on={on} />
      <p id="tool-hint" className="-mt-2 text-sm text-gray-500 dark:text-gray-400"><Bi
        cs={<>{HINT_CS[view.tool]} Ctrl + kolečko přibližuje; tlačítko maximalizace vyplní obrazovku a Escape ji obnoví.</>}
        en={<>{HINT[view.tool]} Ctrl + wheel zooms; the maximize button fills the screen and Escape restores it.</>}
      /></p>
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
