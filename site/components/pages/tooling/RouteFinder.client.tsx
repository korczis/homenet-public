'use client';
// The route finder of the Tooling page: Dijkstra over the link costs, as algoglyph runs it,
// between two nodes of the data and over the allowed link kinds. The route is drawn on the graph
// (the viz layer's graph component, from a GraphSpec), its single points of failure are marked
// with a halo, the links of a kind that is switched off fade, and a click on a node picks the
// next endpoint (a Ctrl or middle click opens its page). The endpoints, kinds and layout live in
// the address.
import { useEffect, useMemo, useState } from 'react';
import { chokepoints, shortestPath } from '../../../src/lib/model.mjs';
import { Checkbox, Select } from '../../viz/Controls';
import { Graph, type GraphSpec, type Marks } from '../../viz/Graph.client';
import { getState, setState } from '../../viz/url-state.client';
import { Note } from '../../ui/Tone';
import { Button } from '../../ui/Button';
import { Bi } from '../../ui/Bi';

type Link = { from: string; to: string; kind: string; cost: number };
type Best = { path: string[]; cost: number; expansions: number; hops: Link[] } | null;


const LAYOUTS: [string, string][] = [['tree', 'Tree'], ['rings', 'Rings']];

export function RouteFinder({ spec, names, links, kinds, from: from0, to: to0 }: {
  spec: GraphSpec; names: string[]; links: Link[]; kinds: string[]; from: string; to: string;
}) {
  const defaults = { from: from0, to: to0, via: kinds };
  const [s, set] = useState(defaults);
  const [pick, setPick] = useState<'from' | 'to'>('from');

  useEffect(() => {
    const q = getState(defaults);
    set({
      from: names.includes(q.from) ? q.from : from0,
      to: names.includes(q.to) ? q.to : to0,
      via: q.via.filter((k) => kinds.includes(k)),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const update = (patch: Partial<typeof defaults>) => {
    set((v) => ({ ...v, ...patch }));
    setState(patch, defaults);
  };

  const best = shortestPath({ links }, s.from, s.to, s.via) as Best;
  const choke = best && s.via.length === kinds.length ? chokepoints({ links }, s.from, s.to) as string[] : [];

  // A click picks the next endpoint: first the start, then the end.
  const on = { node: (id: string) => { update({ [pick]: id }); setPick(pick === 'from' ? 'to' : 'from'); } };

  // the route lit (its nodes and the links of its hops), its single points of failure haloed,
  // the links of a kind that is switched off faded
  const marks = useMemo(() => {
    const nodes: Record<string, string[]> = {};
    const edges: Record<string, string[]> = {};
    const add = (to: Record<string, string[]>, id: string, mark: string) => { (to[id] ||= []).push(mark); };
    for (const e of spec.edges) if (!s.via.includes(e.kind)) add(edges, e.id, 'faded');
    for (const n of choke) add(nodes, n, 'choke');
    for (const n of best?.path || []) add(nodes, n, 'hit');
    for (const h of best?.hops || []) {
      for (const e of spec.edges) if ([e.source, e.target].sort().join() === [h.from, h.to].sort().join()) add(edges, e.id, 'hit');
    }
    return { nodes, edges } as Marks;
  }, [spec, s.via.join(), best?.path.join('>'), choke.join()]); // eslint-disable-line react-hooks/exhaustive-deps

  const controls = (
    <>
      <Select id="route-from" label="From" options={names} value={s.from} onChange={(from) => update({ from })} />
      <Button id="route-swap" variant="alternative" aria-label="Swap the endpoints" title="Swap the endpoints"
        onClick={() => update({ from: s.to, to: s.from })}>⇄</Button>
      <Select id="route-to" label="To" options={names} value={s.to} onChange={(to) => update({ to })} />
      <div className="flex flex-wrap gap-3" role="group" aria-label="Allowed link kinds">
        {kinds.map((k) => (
          <Checkbox key={k} name="route-kind" value={k} text={k} checked={s.via.includes(k)}
            onChange={(on) => update({ via: kinds.filter((x) => (x === k ? on : s.via.includes(x))) })} />
        ))}
      </div>
    </>
  );
  return (
    <>
      <Graph id="route" title="Route finder (Dijkstra, as algoglyph runs it)" label="Graph with the cheapest route between two nodes highlighted"
        own controls={controls} spec={spec} layouts={LAYOUTS} marks={marks} on={on} />
      {/* data-pick (which slot the next graph click fills) is page state read by the e2e suite: it
          lives once on the hint element, never one copy per language, or [data-pick] would match two. */}
      <p id="route-hint" data-pick={pick} className="-mt-2 text-sm text-gray-500 dark:text-gray-400">
        <Bi
          cs={<>Klikni na uzel v grafu, ať se stane <b>{pick === 'from' ? 'začátkem' : 'koncem'}</b> cesty; další klik nastaví {pick === 'from' ? 'konec' : 'začátek'}. Ctrl nebo prostřední klik otevře stránku uzlu; Ctrl + kolečko přibližuje.</>}
          en={<>Click a node on the graph to make it the route&apos;s <b>{pick === 'from' ? 'start' : 'end'}</b>; the next click sets the {pick === 'from' ? 'end' : 'start'}. A Ctrl or middle click opens the node&apos;s page; Ctrl + wheel zooms.</>}
        />
      </p>
      <div id="route-result" aria-live="polite">
        {best ? (
          <div data-route={best.path.join('>')} data-cost={best.cost}>
            <Note tone={choke.length ? 'yellow' : 'primary'}>
              <p className="mb-2"><Bi muted={false}
                cs={<>Z <b>{s.from}</b> do <b>{s.to}</b>: <b>{best.path.join(' → ')}</b>, cena {best.cost}, {best.expansions} expanzí.</>}
                en={<>From <b>{s.from}</b> to <b>{s.to}</b>: <b>{best.path.join(' → ')}</b>, cost {best.cost}, {best.expansions} expansions.</>}
              /></p>
              <ol className="ml-5 list-decimal">
                {best.hops.map((h, i) => <li key={i}>{h.from} → {h.to} <span className="text-gray-500 dark:text-gray-400">({h.kind}, {h.cost})</span></li>)}
              </ol>
              {choke.length ? <p className="mt-2" data-choke={choke.join(',')}><Bi muted={false}
                cs={<>Jediné body selhání na cestě: <b>{choke.join(', ')}</b>. Ztrať jeden a není žádná cesta.</>}
                en={<>Single points of failure on the way: <b>{choke.join(', ')}</b>. Lose one and there is no route at all.</>}
              /></p> : null}
            </Note>
          </div>
        ) : (
          <div data-route="none">
            <Note tone="yellow"><Bi muted={false}
              cs={<>Z <b>{s.from}</b> do <b>{s.to}</b>: žádná cesta. Povolené druhy spojů: {s.via.length ? s.via.join(', ') : 'žádné druhy spojů'}.</>}
              en={<>From <b>{s.from}</b> to <b>{s.to}</b>: no route. Allowed link kinds: {s.via.length ? s.via.join(', ') : 'no link kinds'}.</>}
            /></Note>
          </div>
        )}
      </div>
    </>
  );
}
