// The algoglyph shortest paths of the Network page: pick a machine and a target, and the path
// algoglyph computed lights up on the topology. With a what-if active, the card also gives the
// path the same Dijkstra finds over what is left.
import type { ReactNode } from 'react';
import { plural } from '../../../src/lib/model.mjs';
import { Select } from '../../viz/Controls';
import { Card } from '../../ui/Card';
import { Note } from '../../ui/Tone';
import { Bi } from '../../ui/Bi';

export type AlgoRoute = { from: string; to: string; path: string[]; cost: number; hops: number };
export type RouteResult = {
  from: string; to: string; algo: AlgoRoute | null; active: boolean;
  after: { path: string[]; cost: number } | null; hidden: number;
};

function Result({ r, version, algoglyph }: { r: RouteResult; version: string | null; algoglyph: string }) {
  if (!r.from) return <div data-route-state="none"><Note><Bi muted={false} cs="Žádná cesta nevybrána. Vyber stroj výše; klik na graf místo toho prozkoumá uzel." en="No path chosen. Pick a machine above; a click on the graph inspects a node instead." /></Note></div>;
  if (!r.algo) return <div data-route-state="missing"><Note tone="yellow"><Bi muted={false} cs={<>algoglyph nenašel žádnou cestu z {r.from} do {r.to}.</>} en={<>algoglyph computed no path from {r.from} to {r.to}.</>} /></Note></div>;
  const { algo } = r;
  return (
    <div data-route-state="shown" data-route-path={algo.path.join(' ')}>
      <Note>
        <b>{algo.path.join(' → ')}</b>: cost {algo.cost}, {plural(algo.hops, 'hop')}.
        {r.hidden > 0 && !r.active ? ` ${r.hidden} of its links are hidden by the kind filter.` : ''}
        {' '}Computed by <a className="underline" href={algoglyph}>algoglyph</a>{version ? ` ${version}` : ''}.
        {r.active ? (
          <span className="mt-2 block" data-whatif-route={r.after ? r.after.path.join(' ') : 'none'}>
            After the what-if: {r.after ? <><b>{r.after.path.join(' → ')}</b>, cost {r.after.cost} ({r.after.cost - algo.cost >= 0 ? '+' : ''}{r.after.cost - algo.cost}).</> : <b>no path at all.</b>}
          </span>
        ) : null}
      </Note>
    </div>
  );
}

export function RouteCard({ intro, sources, targets, result, version, algoglyph, onFrom, onTo }: {
  intro: ReactNode; sources: string[]; targets: string[]; result: RouteResult; version: string | null; algoglyph: string;
  onFrom: (v: string) => void; onTo: (v: string) => void;
}) {
  return (
    <Card title="Shortest paths, computed by algoglyph">
      {intro}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Select id="route-from" label="From" options={[['', 'choose a machine'], ...sources]} value={result.from} onChange={onFrom} />
        <Select id="route-to" label="To" options={targets} value={result.to} onChange={onTo} />
      </div>
      <div id="route-result" aria-live="polite"><Result r={result} version={version} algoglyph={algoglyph} /></div>
    </Card>
  );
}
