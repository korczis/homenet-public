// The node panel of the Network page: the chosen node's facts, services and links, each link a
// way to the neighbour's panel or a what-if cut, and the node itself a what-if stop. Without a
// chosen node it is an empty state that says how to choose one.
import { KIND_TEXT } from '../../../src/lib/model.mjs';
import { Card } from '../../ui/Card';
import { Note } from '../../ui/Tone';
import { Bi } from '../../ui/Bi';
import { linkId, type Link } from '../../sections/what-if';
import { A } from '../../ui/Link';
import { Button, ButtonLink } from '../../ui/Button';

export type PanelHost = {
  name: string; role: string; os: string; arch?: string; attachment: string; tailnet: boolean;
  dns_resolver?: boolean; agent?: boolean; pages?: boolean; services?: string[];
};


export function NodePanel({ name, host, links, files, stopped, cut, onNode, onStop, onCut }: {
  name: string; host?: PanelHost; links: Link[]; files: Record<string, string>; stopped: string[]; cut: string[];
  onNode: (id: string) => void; onStop: (id: string) => void; onCut: (id: string) => void;
}) {
  if (!name) {
    return (
      <Card id="node-empty" title="Panel uzlu / Node panel">
        <Note><Bi muted={false}
          cs={<>Žádný uzel nevybrán. Klikni na stroj v grafu, nebo na odkaz <b>graph</b> v tabulce níže, a uvidíš zde jeho fakta, služby a spoje.</>}
          en={<>No node chosen. Click a machine on the graph, or a <b>graph</b> link in the table below, to see its facts, services and links here.</>}
        /></Note>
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
              <A href={`?node=${encodeURIComponent(l.other)}`} data-node-link={l.other}
                onClick={(e) => { e.preventDefault(); onNode(l.other); }}>{l.other}</A>
              {' '}over {KIND_TEXT[l.kind as keyof typeof KIND_TEXT] || l.kind} (cost {l.cost})
            </span>
            <Button variant="alternative" size="xs" data-cut-link={l.id} onClick={() => onCut(l.id)}>
              {cut.includes(l.id) ? 'restore link' : 'cut link'}
            </Button>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <ButtonLink href={files[name]} variant="alternative" size="xs">Open the page of {name}</ButtonLink>
        <Button variant="alternative" size="xs" data-panel-stop={name} onClick={() => onStop(name)}>
          {off ? `Start ${name} again` : `Stop ${name}`}
        </Button>
      </div>
    </Card>
  );
}
