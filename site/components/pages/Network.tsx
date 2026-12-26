// Network (network.html): the topology lab (graph, kind filter, layout, node panel, algoglyph
// shortest paths, and the "cut a link / stop a machine" what-if), what a single loss cuts off,
// how to read the graph, and every machine with its links. Static markup carries every fact.
import { linkKinds, neighbours, nodes, algoglyphPaths, ALGOGLYPH_URL } from '../../src/lib/model.mjs';
import { graphSpec } from '../../src/lib/graph-spec.mjs';
import { withLayouts } from '../../src/lib/graph-layout.mjs';
import { join, linkTo, vertexKind } from '../../src/lib/routes.mjs';
import { entityFile, pageHref } from '../../src/lib/links.mjs';
import { plural } from '../../src/lib/site.mjs';
import type { Site } from '../../src/data';
import { Rich } from '../sections/Rich';
import { Sections } from '../sections/Sections';
import { Card, P } from '../ui/Card';
import { Bi } from '../ui/Bi';
import { Lab } from './network/Lab.client';
import { linkId, scenarioHref, singlePoints, type Link, type Net } from '../sections/what-if';
import { A } from '../ui/Link';

type Host = {
  name: string; role: string; os: string; arch?: string; attachment: string; tailnet: boolean;
  dns_resolver?: boolean; agent?: boolean; pages?: boolean; services?: string[];
};

export function Network({ site }: { site: Site }) {
  const { data, index } = site;
  const kinds = linkKinds(data) as { kind: string; text: string; cost: number; links: number }[];
  const all = nodes(data) as { name: string }[];
  const hosts = data.hosts as Host[];
  const links = data.links as Link[];
  const g = algoglyphPaths(data);
  const files = Object.fromEntries(all.map((n) => [n.name, entityFile(index, vertexKind(data, n.name), n.name) as string]));
  const linkFiles = Object.fromEntries(links.map((l) => [linkId(l), entityFile(index, 'link', linkId(l)) as string]));
  const root = all.some((n) => n.name === 'internet') ? 'internet' : hosts.find((h) => h.role === 'gateway')?.name;
  // every node opens its own page, through the one link function (entityFile)
  const spec = withLayouts(graphSpec(data, { href: (name: string) => files[name], root }));
  const net: Net = { hosts, links, resolvers: data.dns.resolvers };
  const who = (names: string[]) => (names.length ? join(names.map((n) => linkTo(index, 'host', n)), ', ') : '-');
  const rows = hosts.map((h) => [
    [linkTo(index, 'host', h.name), ' ', { link: pageHref('network', { node: h.name }), text: 'graph' }],
    linkTo(index, 'role', h.role), h.os, h.arch || '-', h.attachment,
    h.tailnet ? { badge: 'yes', tone: 'green' } : { badge: 'no', tone: 'gray' },
    h.dns_resolver ? { badge: 'resolver', tone: 'primary' } : '',
    join((h.services || []).map((x) => linkTo(index, 'service', x)), ', '),
    join(neighbours(data, h.name).map((n: { name: string }) => linkTo(index, vertexKind(data, n.name), n.name)), ', '),
  ]);
  const lossRows = singlePoints(net).map((p) => [
    p.removed.stop.length
      ? ['stop ', linkTo(index, vertexKind(data, p.id), p.id)]
      : ['cut ', linkTo(index, 'link', p.id, p.id.replace('--', ' ↔ '))],
    who(p.impact.lostInternet), who(p.impact.lostDns),
    { link: scenarioHref(p.removed), text: 'try it' },
  ]);
  const intro = g.routes.length ? (
    <P><Bi
      cs={<>{g.routes.length} nejkratších cest od každého stroje k {join(g.to.map((x: string) => <code key={x}>{x}</code>), ', ')}, spočítaných <A href={ALGOGLYPH_URL}>algoglyphem</A>{g.version ? ` ${g.version}` : ''} (Dijkstra nad náklady spojů, volaný jako nástroj přes MCP při exportu dat). Vyber stroj: jeho cesta se rozsvítí na topologii a každý jiný uzel a spoj pohasne.</>}
      en={<>{plural(g.routes.length, 'shortest path')} from every machine to {join(g.to.map((x: string) => <code key={x}>{x}</code>), ', ')}, computed by <A href={ALGOGLYPH_URL}>algoglyph</A>{g.version ? ` ${g.version}` : ''} (Dijkstra over the link costs, called as a tool over MCP when the data is exported). Pick a machine: its path lights up on the topology, and every other node and link fades.</>}
    /></P>
  ) : null;
  return (
    <>
      <Lab
        spec={spec} files={files} linkFiles={linkFiles}
        label={`Network graph of ${all.length} nodes and ${links.length} links`}
        hosts={hosts} links={links} resolvers={data.dns.resolvers} kinds={kinds}
        routes={g.routes} version={g.version} algoglyph={ALGOGLYPH_URL} intro={intro}
      />
      <Sections specs={[{
        component: 'table', id: 'single-points', title: 'Co odřízne jediná ztráta / What a single loss cuts off',
        subtitle: {
          cs: 'Každý uzel zastavený zvlášť a každý spoj přerušený zvlášť, spočítané týmž algoritmem Dijkstra nad náklady spojů. Vypsány jsou ztráty, které nechají běžící stroj bez internetu nebo bez DNS resolveru; „vyzkoušej" otevře scénář v laboratoři co-kdyby výše.',
          en: 'Each node stopped alone and each link cut alone, computed with the same Dijkstra over the link costs. Listed are the losses that leave a running machine without the internet or without a DNS resolver; "try it" opens the scenario in the what-if lab above.',
        },
        headers: ['Lose', 'Machines without the internet', 'Machines without DNS', 'Scenario'], rows: lossRows,
        empty: 'No single machine or link cuts anyone off: every machine has a second way to the internet and to a resolver.',
      }]} />
      <Card title="How to read it">
        <ul className="space-y-1 text-gray-500 dark:text-gray-400">
          {/* The link-kind name and its description are topology data; set each line aside. */}
          {kinds.map((k) => <li key={k.kind}><span data-lang-aside><Rich value={linkTo(index, 'kind', k.kind)} />: {k.text}, routing cost {k.cost}, {plural(k.links, 'link')}</span></li>)}
          <li><Bi
            cs={<>Zelená tečka značí stroj na tailnetu. Strom běží od internetu doprava; tailnet a stroje, které se domů dostanou jen přes něj, stojí pod ním. Prstence dávají internet doprostřed; fyzikální rozvržení nechává spoje táhnout a stroje se odpuzovat.</>}
            en={<>A green dot marks a machine on the tailnet. The tree runs from the internet to the right; the tailnet and the machines that reach home only through it stand under it. The rings put the internet in the middle; the physics layout lets the links pull and the machines push apart.</>}
          /></li>
          <li><Bi
            cs={<>Popisky spojů se objeví jen na spojích zvoleného stroje a rozsvícené cesty. Kliknutí na stroj otevře jeho panel zde; Ctrl nebo prostřední klik otevře jeho vlastní stránku.</>}
            en={<>Link labels appear only on the links of the chosen machine and of a lit path. A click on a machine opens its panel here; a Ctrl or middle click opens its own page.</>}
          /></li>
        </ul>
      </Card>
      <Sections specs={[{ component: 'table', id: 'host-table', title: 'Machines', headers: ['Machine', 'Role', 'OS', 'Arch', 'Attached by', 'Tailnet', 'DNS', 'Services', 'Neighbours'], rows, empty: 'No machines.' }]} />
    </>
  );
}
