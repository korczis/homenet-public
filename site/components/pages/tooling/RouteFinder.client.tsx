'use client';
// The route finder of the Tooling page: Dijkstra over the link costs, as algoglyph runs it,
// between two nodes of the data and over the allowed link kinds. The route is drawn on the graph,
// its single points of failure are marked with a halo, and a click on a node picks the next
// endpoint. The endpoints and kinds live in the address.
import type cytoscape from 'cytoscape';
import { useEffect, useRef, useState } from 'react';
import { chokepoints, shortestPath } from '../../../src/lib/model.mjs';
import { Checkbox, Select } from '../../viz/Controls';
import { Frame } from '../../viz/Frame.client';
import { layoutFor } from '../../viz/graph';
import { getState, setState } from '../../viz/url-state.client';
import { useGraph } from '../../viz/use-graph.client';
import { Note } from '../../ui/Tone';

type Link = { from: string; to: string; kind: string; cost: number };
type Best = { path: string[]; cost: number; expansions: number; hops: Link[] } | null;

const BUTTON = 'inline-flex items-center rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-900 hover:bg-gray-100 hover:text-primary-700 focus:ring-4 focus:ring-gray-100 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700 dark:hover:text-white dark:focus:ring-gray-700';

export function RouteFinder({ elements, names, links, kinds, root, from: from0, to: to0 }: {
  elements: object[]; names: string[]; links: Link[]; kinds: string[]; root?: string; from: string; to: string;
}) {
  const defaults = { from: from0, to: to0, via: kinds };
  const [s, set] = useState(defaults);
  const [pick, setPick] = useState<'from' | 'to'>('from');
  const box = useRef<HTMLDivElement>(null);
  const cy = useGraph(box, elements as cytoscape.ElementDefinition[], layoutFor('breadthfirst', root) as cytoscape.LayoutOptions);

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

  // A tap picks the next endpoint: first the start, then the end.
  const tap = useRef<(id: string) => void>(null!);
  tap.current = (id) => { update({ [pick]: id }); setPick(pick === 'from' ? 'to' : 'from'); };
  useEffect(() => { cy?.on('tap', 'node', (e) => tap.current(e.target.id())); }, [cy]);

  useEffect(() => {
    if (!cy) return;
    cy.elements().removeClass('hit faded choke');
    cy.edges().filter((e) => !s.via.includes(e.data('kind'))).addClass('faded');
    for (const n of choke) cy.getElementById(n).addClass('choke');
    if (best) {
      for (const n of best.path) cy.getElementById(n).addClass('hit');
      for (const h of best.hops) {
        cy.edges().filter((e) => (e.data('source') === h.from && e.data('target') === h.to) || (e.data('source') === h.to && e.data('target') === h.from)).addClass('hit');
      }
    }
    box.current!.dataset.synced = 'true';
  }, [cy, s, best?.path.join('>'), choke.join()]);

  const controls = (
    <>
      <Select id="route-from" label="From" options={names} value={s.from} onChange={(from) => update({ from })} />
      <button type="button" id="route-swap" className={BUTTON} aria-label="Swap the endpoints" title="Swap the endpoints"
        onClick={() => update({ from: s.to, to: s.from })}>⇄</button>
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
      <Frame id="route" title="Route finder (Dijkstra, as algoglyph runs it)" label="Graph with the cheapest route between two nodes highlighted" height="h-[22rem] sm:h-[26rem]" controls={controls} boxRef={box} />
      <p id="route-hint" className="-mt-2 text-sm text-gray-500 dark:text-gray-400">
        Click a node on the graph to make it the route&apos;s <b data-pick={pick}>{pick === 'from' ? 'start' : 'end'}</b>; the next click sets the {pick === 'from' ? 'end' : 'start'}. Ctrl + wheel zooms.
      </p>
      <div id="route-result" aria-live="polite">
        {best ? (
          <div data-route={best.path.join('>')} data-cost={best.cost}>
            <Note tone={choke.length ? 'yellow' : 'primary'}>
              <p className="mb-2">From <b>{s.from}</b> to <b>{s.to}</b>: <b>{best.path.join(' → ')}</b>, cost {best.cost}, {best.expansions} expansions.</p>
              <ol className="ml-5 list-decimal">
                {best.hops.map((h, i) => <li key={i}>{h.from} → {h.to} <span className="text-gray-500 dark:text-gray-400">({h.kind}, {h.cost})</span></li>)}
              </ol>
              {choke.length ? <p className="mt-2" data-choke={choke.join(',')}>Single points of failure on the way: <b>{choke.join(', ')}</b>. Lose one and there is no route at all.</p> : null}
            </Note>
          </div>
        ) : (
          <div data-route="none">
            <Note tone="yellow">From <b>{s.from}</b> to <b>{s.to}</b>: no route. Allowed link kinds: {s.via.length ? s.via.join(', ') : 'no link kinds'}.</Note>
          </div>
        )}
      </div>
    </>
  );
}
