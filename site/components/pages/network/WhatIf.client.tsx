// The what-if card of the Network page: stop a node or cut a link (here, in the node panel or
// on the graph), then read who loses the internet or DNS and every machine's new shortest path,
// all computed in the browser from the data (components/sections/what-if.ts over the Dijkstra of src/lib/model.mjs).
import { Fragment } from 'react';
import { Select } from '../../viz/Controls';
import { Card, P } from '../../ui/Card';
import { Stat } from '../../ui/Stat';
import { Badge, Note } from '../../ui/Tone';
import { linkId, type Impact, type Link, type Removed, type Route, type Row } from '../../sections/what-if';
import { A } from '../../ui/Link';
import { Button } from '../../ui/Button';
import { Table, Td, Tr } from '../../ui/Table';


function PathText({ route, files }: { route: Route | null; files: Record<string, string> }) {
  if (!route) return <span className="font-medium text-red-700 dark:text-red-400">none</span>;
  return (
    <span>
      {route.path.map((n, i) => <Fragment key={n}>{i ? ' → ' : ''}<A href={files[n]}>{n}</A></Fragment>)}
      <span className="text-gray-500 dark:text-gray-400"> (cost {route.cost})</span>
    </span>
  );
}

function Status({ row }: { row: Row }) {
  if (row.stopped) return <Badge tone="gray">stopped</Badge>;
  const out = [
    row.lostInternet ? <Badge key="i" tone="red">no internet</Badge> : null,
    row.lostDns ? <Badge key="d" tone="red">no DNS</Badge> : null,
    row.rerouted ? <Badge key="r" tone="yellow">rerouted</Badge> : null,
  ].filter(Boolean);
  return out.length ? <>{out}</> : <Badge tone="green">unchanged</Badge>;
}

const status = (row: Row) => (row.stopped ? 'stopped' : [row.lostInternet && 'no-internet', row.lostDns && 'no-dns', row.rerouted && 'rerouted'].filter(Boolean).join(' ') || 'unchanged');

export function WhatIf({ impact, removed, names, links, files, linkFiles, onStop, onCut, onReset }: {
  impact: Impact; removed: Removed; names: string[]; links: Link[]; files: Record<string, string>;
  linkFiles: Record<string, string>; onStop: (id: string) => void; onCut: (id: string) => void; onReset: () => void;
}) {
  const active = removed.cut.length + removed.stop.length > 0;
  const label = (id: string) => id.replace('--', ' ↔ ');
  return (
    <Card id="whatif" title="What if: stop a node, cut a link"
      subtitle="Take something away and see who loses the internet or DNS, and the new shortest paths. Everything is computed here in the browser from the data, with the same link costs and Dijkstra as the paths above.">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Select id="whatif-stop" label="Stop" value="" onChange={onStop}
          options={[['', 'choose a node'], ...names.filter((n) => !removed.stop.includes(n))]} />
        <Select id="whatif-cut" label="Cut" value="" onChange={onCut}
          options={[['', 'choose a link'], ...links.map(linkId).filter((id) => !removed.cut.includes(id)).map((id): [string, string] => [id, label(id)])]} />
        <Button id="whatif-reset" disabled={!active} onClick={onReset}>Restore everything</Button>
      </div>
      {active ? (
        <>
          <div className="mb-4 flex flex-wrap gap-2" aria-label="Taken away">
            {removed.stop.map((n) => <Button key={n} variant="danger" size="xs" data-restore={`stop:${n}`} onClick={() => onStop(n)} title="Start it again">stopped {n} ×</Button>)}
            {removed.cut.map((id) => <Button key={id} variant="danger" size="xs" data-restore={`cut:${id}`} onClick={() => onCut(id)} title="Restore the link">cut {label(id)} ×</Button>)}
          </div>
          <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Stat value={<span data-whatif-count="internet">{impact.lostInternet.length}</span>} label="lose the internet" note={impact.lostInternet.join(', ') || 'nobody'} />
            <Stat value={<span data-whatif-count="dns">{impact.lostDns.length}</span>} label="lose DNS" note={impact.lostDns.join(', ') || 'nobody'} />
            <Stat value={<span data-whatif-count="rerouted">{impact.rerouted.length}</span>} label="take a new path" note={impact.rerouted.join(', ') || 'nobody'} />
          </div>
        </>
      ) : (
        <div className="mb-4"><Note>Nothing is taken away. Choose a node to stop or a link to cut above, use <b>Stop a node</b> or <b>Cut a link</b> in the graph&apos;s toolbar and click, or open a scenario from <A href="#single-points">what a single loss cuts off</A>. The table shows every machine&apos;s path as it is now.</Note></div>
      )}
      <P>Each machine&apos;s cheapest way to the internet and to the nearest running DNS resolver{active ? ', after the what-if, with the path before it when it changed' : ''}.</P>
      <Table id="whatif-table" head={['Machine', 'To the internet', 'To DNS', 'Status']}>
            {impact.rows.map((r) => (
              <Tr key={r.name} data-machine={r.name} data-status={status(r)}>
                <Td head><A href={files[r.name]}>{r.name}</A></Td>
                {(['internet', 'dns'] as const).map((k) => (
                  <Td key={k} wide muted>
                    {r.stopped ? '-' : <PathText route={r.after[k]} files={files} />}
                    {!r.stopped && active && r.after[k]?.path.join() !== r.before[k]?.path.join() ? (
                      <div className="text-xs">was <PathText route={r.before[k]} files={files} /></div>
                    ) : null}
                  </Td>
                ))}
                <Td><Status row={r} /></Td>
              </Tr>
            ))}
      </Table>
      <p className="mt-4 text-sm text-gray-500 dark:text-gray-400">
        A machine on the tailnet only is judged by its way home: the tailnet meets the home network at its subnet routers. Each cut link has its own page: {removed.cut.length ? removed.cut.map((id, i) => <Fragment key={id}>{i ? ', ' : ''}<A href={linkFiles[id]}>{label(id)}</A></Fragment>) : 'none is cut'}.
      </p>
    </Card>
  );
}
