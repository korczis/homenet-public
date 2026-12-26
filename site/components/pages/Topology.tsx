// Topology (topology.html): the network graded by hop — how far from the edge (the internet) each
// machine sits, drawn as a tiered graph, listed tier by tier, and backed by the shortest paths
// algoglyph computes over the link costs. A different lens from the Network lab (free graph plus
// what-if) and from Measured (the raw fping/traceroute numbers): here the organising idea is the
// hop grade. Bilingual (owner doctrine 2026-12-26). Static markup carries every fact.
import {
  algoglyphPaths, ALGOGLYPH_URL, hopRanks, linkKinds, measuredOf, nodes,
} from '../../src/lib/model.mjs';
import { hopGraphSpec } from '../../src/lib/graph-spec.mjs';
import { withLayouts } from '../../src/lib/graph-layout.mjs';
import { key, linkTo, vertexKind } from '../../src/lib/routes.mjs';
import { entityFile } from '../../src/lib/links.mjs';
import type { Site } from '../../src/data';
import { Graph, type GraphSpec } from '../viz/Graph.client';
import { Sections } from '../sections/Sections';
import { Rich, type Inline } from '../sections/Rich';
import { Card, P } from '../ui/Card';
import { A } from '../ui/Link';
import { Bi, bit } from '../ui/Bi';

type Host = { name: string; role: string; attachment: string; tailnet: boolean };
type Rtt = { rtt_ms?: { avg: number | null } | null } | null;
const avg = (p: Rtt) => (p && p.rtt_ms ? p.rtt_ms.avg : null);
const cell = (v: number | null) => (v === null ? '—' : String(v));

export function Topology({ site }: { site: Site }) {
  const { data, index } = site;
  const all = nodes(data) as { name: string; virtual: boolean }[];
  const hosts = data.hosts as Host[];
  const root = all.some((n) => n.name === 'internet') ? 'internet' : hosts.find((h) => h.role === 'gateway')?.name;
  const rank = hopRanks(data, root) as Map<string, number>;
  const href = (name: string) => (index.has(key(vertexKind(data, name), name)) ? (entityFile(index, vertexKind(data, name), name) as string) : null);
  const spec = withLayouts(hopGraphSpec(data, { href: (n: string) => href(n), root })) as GraphSpec;
  const kinds = linkKinds(data) as { kind: string; text: string; cost: number; links: number }[];
  const overlay = kinds.filter((k) => k.kind === 'tailnet').reduce((n, k) => n + k.links, 0);
  const far = Math.max(0, ...rank.values());
  const g = algoglyphPaths(data);

  // Every node that has a page, with its hop grade, listed deepest last. Hosts carry their measured
  // round-trip time; a virtual node (internet, the tailnet) carries none.
  const graded = all
    .filter((n) => rank.has(n.name) && href(n.name))
    .sort((a, b) => (rank.get(a.name)! - rank.get(b.name)!) || a.name.localeCompare(b.name));
  const m = (name: string) => (data.measured ? measuredOf(data, name) : null);
  const gradeRows = graded.map((n) => {
    const host = hosts.find((h) => h.name === n.name);
    const meas = m(n.name) as { lan?: Rtt; tailnet?: Rtt } | null;
    return [
      linkTo(index, vertexKind(data, n.name), n.name),
      { badge: `hop ${rank.get(n.name)}`, tone: rank.get(n.name) === 0 ? 'primary' : 'gray' },
      host ? host.attachment : '—',
      meas ? cell(avg(meas.lan ?? null)) : '—',
      meas ? cell(avg(meas.tailnet ?? null)) : '—',
    ];
  });

  const routeRows = g.routes.map((r: { from: string; to: string; hops: number | null; cost: string | null; path: string[]; status: string }) => [
    linkTo(index, vertexKind(data, r.from), r.from),
    linkTo(index, vertexKind(data, r.to), r.to),
    r.hops === null ? '—' : String(r.hops),
    r.cost ?? '—',
    r.path.length ? r.path.map((p, i) => [i ? ' → ' : '', linkTo(index, vertexKind(data, p), p)]).flat() : r.status,
  ]);

  return (
    <>
      <Card title={bit('Síť podle hopů', 'The network, by hop')}>
        <P>
          <Bi
            cs={<>Každý stroj má <b>hop stupeň</b>: kolik síťových skoků ho dělí od okraje sítě — od internetu. Internet je stupeň 0, ISP box 1, hlavní router 2 a tak dál dovnitř. Graf i tabulka jsou obarvené podle stupně, ne podle role, takže je vidět tvar sítě od kraje ke středu. Trasy a jejich cenu počítá <A href={ALGOGLYPH_URL}>algoglyph</A> (Dijkstra nad cenami linek, volaný jako nástroj přes MCP při exportu dat). Na veřejné stránce nejsou žádné adresy — jen veřejná jména strojů.</>}
            en={<>Every machine has a <b>hop grade</b>: how many network hops separate it from the edge of the network — from the internet. The internet is grade 0, the ISP box 1, the main router 2, and so on inward. The graph and the table are coloured by grade, not by role, so the shape of the network from edge to core is visible at a glance. The routes and their cost are computed by <A href={ALGOGLYPH_URL}>algoglyph</A> (Dijkstra over the link costs, called as a tool over MCP when the data is exported). No addresses appear on the public page — only machines&apos; public names.</>}
          />
        </P>
      </Card>
      <Graph id="topology-graph"
        title={bit('Topologie podle hopů', 'Topology by hop grade')}
        label={bit(`Graf sítě obarvený podle hop stupně, ${graded.length} strojů`, `Network graph coloured by hop grade, ${graded.length} machines`)}
        spec={spec}
        own
      />
      <Sections specs={[
        { component: 'stats', items: [
          { value: far, label: bit('nejhlubší hop', 'deepest hop') },
          { value: graded.length, label: bit('strojů na mapě', 'machines mapped') },
          { value: data.links.length, label: bit('linek', 'links') },
          { value: overlay, label: bit('překryvných linek (Tailscale)', 'overlay links (Tailscale)') },
        ] },
        { component: 'table', id: 'by-hop', title: bit('Podle hop stupně', 'By hop grade'),
          subtitle: bit('Stroje seřazené podle vzdálenosti od okraje sítě; RTT je měřené jádrem (fping), prázdné u virtuálních uzlů.', 'Machines ordered by distance from the edge; round-trip time is measured by the core (fping), blank for virtual nodes.'),
          search: true, sort: true,
          headers: [bit('Stroj', 'Machine'), bit('Stupeň', 'Grade'), bit('Připojen', 'Attached'), 'LAN ms', 'Tailscale ms'],
          empty: bit('Žádné uzly nejsou dosažitelné z okraje.', 'No nodes are reachable from the edge.'),
          rows: gradeRows },
        { component: 'table', id: 'algoglyph-paths', title: bit('Nejkratší trasy (algoglyph)', 'Shortest paths (algoglyph)'),
          subtitle: bit('Z každého stroje k jádru a bránám, spočítané algoglyphem Dijkstrou nad cenami linek.', 'From every machine to the core and the gateways, computed by algoglyph with Dijkstra over the link costs.'),
          search: true, sort: true,
          headers: [bit('Z', 'From'), bit('Do', 'To'), bit('Hopů', 'Hops'), bit('Cena', 'Cost'), bit('Trasa', 'Path')],
          empty: bit('Žádné trasy nejsou exportované.', 'No paths are exported.'),
          rows: routeRows },
      ]} />
      <Card title={bit('Jak to číst', 'How to read it')}>
        <ul className="space-y-1 text-gray-500 dark:text-gray-400">
          <li><Bi cs={<>Barva uzlu je jeho hop stupeň; strom běží od internetu vlevo/nahoře dovnitř k nejhlubším strojům.</>} en={<>A node&apos;s colour is its hop grade; the tree runs from the internet at the edge inward to the deepest machines.</>} /></li>
          {kinds.map((k) => {
            const kindLink = linkTo(index, 'kind', k.kind) as Inline;
            return (
              <li key={k.kind}>
                <Bi
                  cs={<><Rich value={kindLink} />: {k.text}, cena trasování {k.cost}, {k.links} {k.links === 1 ? 'linka' : 'linek'}.</>}
                  en={<><Rich value={kindLink} />: {k.text}, routing cost {k.cost}, {k.links} {k.links === 1 ? 'link' : 'links'}.</>}
                />
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}
