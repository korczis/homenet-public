// The node panel of the Network page: the chosen node's facts, services and links, each link a
// way to the neighbour's panel or a what-if cut, and the node itself a what-if stop. Without a
// chosen node it is an empty state that says how to choose one.
import { KIND_TEXT } from '../../../src/lib/model.mjs';
import { LINK } from '../../sections/Rich';
import { Card } from '../../ui/Card';
import { Note } from '../../ui/Tone';
import { linkId, type Link } from '../../sections/what-if';

export type PanelHost = {
  name: string; role: string; os: string; arch?: string; attachment: string; tailnet: boolean;
  dns_resolver?: boolean; agent?: boolean; pages?: boolean; services?: string[];
};

const BUTTON = 'inline-flex items-center rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-900 hover:bg-gray-100 hover:text-primary-700 focus:ring-4 focus:ring-gray-100 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700 dark:hover:text-white dark:focus:ring-gray-700';

export function NodePanel({ name, host, links, files, stopped, cut, onNode, onStop, onCut }: {
  name: string; host?: PanelHost; links: Link[]; files: Record<string, string>; stopped: string[]; cut: string[];
  onNode: (id: string) => void; onStop: (id: string) => void; onCut: (id: string) => void;
}) {
  if (!name) {
    return (
      <Card id="node-empty" title="Node panel">
        <Note>No node chosen. Click a machine on the graph, or a <b>graph</b> link in the table below, to see its facts, services and links here.</Note>
      </Card>
    );
  }
  const mine = links.filter((l) => l.from === name || l.to === name)
    .map((l) => ({ id: linkId(l), other: l.from === name ? l.to : l.from, kind: l.kind, cost: l.cost }))
    .sort((a, b) => a.cost - b.cost || a.other.localeCompare(b.other));
  const facts = host
    ? [host.role, host.os, host.arch, `attached by ${host.attachment}`, host.tailnet && 'on the tailnet',
      host.dns_resolver && 'DNS resolver', host.agent && 'metrics agent', host.pages && 'may page'].filter(Boolean).join(' · ')
    : 'A virtual node: not a machine, a network the machines meet in.';
  const off = stopped.includes(name);
  return (
    <Card id="node-panel" title={<span data-panel-title>{name}</span>}>
      <p className="mb-2 text-sm text-gray-500 dark:text-gray-400">{facts}</p>
      {host?.services?.length ? (
        <p className="mb-2 text-sm text-gray-900 dark:text-white" data-panel-services>
          Services: {host.services.map((x, i) => <span key={x}>{i ? ', ' : ''}<code>{x}</code></span>)}
        </p>
      ) : null}
      <ul className="mb-4 space-y-2 text-sm text-gray-900 dark:text-white">
        {mine.map((l) => (
          <li key={l.id} className="flex flex-wrap items-center justify-between gap-2">
            <span>
              <a href={`?node=${encodeURIComponent(l.other)}`} data-node-link={l.other} className={LINK}
                onClick={(e) => { e.preventDefault(); onNode(l.other); }}>{l.other}</a>
              {' '}over {KIND_TEXT[l.kind as keyof typeof KIND_TEXT] || l.kind} (cost {l.cost})
            </span>
            <button type="button" className={BUTTON} data-cut-link={l.id} onClick={() => onCut(l.id)}>
              {cut.includes(l.id) ? 'restore link' : 'cut link'}
            </button>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <a href={files[name]} className={BUTTON}>Open the page of {name}</a>
        <button type="button" className={BUTTON} data-panel-stop={name} onClick={() => onStop(name)}>
          {off ? `Start ${name} again` : `Stop ${name}`}
        </button>
      </div>
    </Card>
  );
}
