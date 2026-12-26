// Tooling (tooling.html): Majordomus, algoglyph and the review loop; the route finder, which
// runs Dijkstra between two nodes over the allowed link kinds, draws the route on the graph and
// marks the single points of failure on the way.
import { linkKinds, nodes } from '../../src/lib/model.mjs';
import { graphSpec } from '../../src/lib/graph-spec.mjs';
import { withLayouts } from '../../src/lib/graph-layout.mjs';
import { entityFile } from '../../src/lib/links.mjs';
import { vertexKind } from '../../src/lib/routes.mjs';
import { toolingFlow } from '../../src/lib/diagrams.mjs';
import type { Site } from '../../src/data';
import { Card, P } from '../ui/Card';
import { Bi } from '../ui/Bi';
import { Mermaid } from '../viz/Mermaid.client';
import { RouteFinder } from './tooling/RouteFinder.client';
import { A } from '../ui/Link';

type Host = { name: string; attachment: string; tailnet: boolean; role: string };

export function Tooling({ site }: { site: Site }) {
  const { data, index } = site;
  const hosts = data.hosts as Host[];
  const names = (nodes(data) as { name: string }[]).map((n) => n.name);
  const from = hosts.filter((h) => h.attachment === 'tailnet').map((h) => h.name).pop() || names[0];
  const to = hosts.find((h) => !h.tailnet && h.role === 'nas')?.name || names[names.length - 1];
  const kinds = linkKinds(data) as { kind: string; cost: number }[];
  const root = names.includes('internet') ? 'internet' : hosts.find((h) => h.role === 'gateway')?.name;
  // every node opens its own page, through the one link function (entityFile)
  const spec = withLayouts(graphSpec(data, { href: (name: string) => entityFile(index, vertexKind(data, name), name) as string, root }));
  return (
    <>
      <Card title="Three tools">
        <P><Bi
          cs={<>Tři nástroje utvářejí, jak se homenet mění. <A href="https://majordomus.dev">Majordomus</A> dohlíží na repozitář: jeho pravidla a brány odmítnou změnu, která je neotestovaná, zastaralá nebo nebezpečná, a jeho životní cyklus úkolu nutí každý kus práce se prokázat, než se počítá za hotový. <A href="https://korczis.github.io/algoglyph/">algoglyph</A> je sbírka algoritmů s typovanými nástroji; homenet mu předá topologii a žádá nejkratší cesty. Revizní smyčka proměňuje každé rozhodnutí v posouzený, závazný plán.</>}
          en={<>Three tools shape how homenet changes. <A href="https://majordomus.dev">Majordomus</A> supervises the repository: its rules and gates refuse a change that is untested, stale or unsafe, and its task lifecycle makes every piece of work prove itself before it counts as done. <A href="https://korczis.github.io/algoglyph/">algoglyph</A> is a collection of algorithms with typed tools; homenet feeds it the topology and asks for shortest paths. The review loop turns every decision into a reviewed, binding plan.</>}
        /></P>
      </Card>
      <Card title="How they fit together"><Mermaid source={toolingFlow()} label="Diagram of how the tools fit together" /></Card>
      <Card title="The route finder">
        <P><Bi
          cs={<>Vyber dva uzly, nebo na ně klikni v grafu, a vypínej druhy spojů, ať vidíš, jak se nejlevnější cesta mění. Cesta se počítá zde v prohlížeči týmž algoritmem Dijkstra, který spouští algoglyph, nad náklady spojů v datech. Uzel se žlutou aurou je jediný bod selhání: bez něj neexistuje žádná cesta.</>}
          en={<>Pick two nodes, or click them on the graph, and switch link kinds off to see how the cheapest route changes. The route is computed here in the browser with the same Dijkstra algoglyph runs, over the costs of the links in the data. A node with a yellow halo is a single point of failure: without it there is no route at all.</>}
        /></P>
      </Card>
      <RouteFinder spec={spec} names={names} links={data.links} kinds={kinds.map((k) => k.kind)} from={from} to={to} />
      <Card title="Why shortest paths matter here">
        <P><Bi
          cs={<>Náklady hran plynou z druhu spoje: {kinds.map((k) => `${k.kind} ${k.cost}`).join(', ')}. Levnější spoj má přednost. <em>Jediný bod selhání</em> je uzel, jehož ztráta nenechá žádnou cestu; nalezení jednoho přimělo projekt přidat druhý subnet router.</>}
          en={<>Edge costs come from the link kind: {kinds.map((k) => `${k.kind} ${k.cost}`).join(', ')}. A cheaper link is preferred. A <em>single point of failure</em> is a node whose loss leaves no route at all; finding one is what made the project add a second subnet router.</>}
        /></P>
      </Card>
    </>
  );
}
