// The graphs of the entity pages and the catalogues, drawn by the viz layer's one graph component
// from a GraphSpec built here on the server: what an entity relates to, around it (`Ego`), and how
// the entities of one kind relate, or the machines some links join (`Relations`). Every
// node is a link to its page. On a phone the relations of a kind show one entity and what it relates
// to, and a tap goes on to the next; an entity with a crowd of neighbours shows them kind by kind.
import { withLayouts } from '../../src/lib/graph-layout.mjs';
import { withStar } from '../../src/lib/graph-preset.mjs';
import { CROWD, egoSpec, relationSpec } from '../../src/lib/graph-spec.mjs';
import { KIND, many } from '../../src/lib/routes.mjs';
import { plural } from '../../src/lib/site.mjs';
import { Graph, type GraphSpec } from '../viz/Graph.client';

export interface EgoProps {
  nodes: { id: string; href: string; center: boolean; kind: string }[];
  edges: { source: string; target: string; kind: string; cost: number }[];
}
export interface RelationsProps {
  nodes: { id: string; name: string; href: string; group: string }[];
  edges: { source: string; target: string; kind: string }[];
}

export function Ego({ title, label, nodes, edges }: EgoProps & { title: string; label: string }) {
  const hubs = nodes.filter((n) => n.center).map((n) => n.id);
  const spec = withStar(egoSpec({ nodes, edges }, { look: (k: string) => KIND[k] }), hubs) as GraphSpec;
  // a crowd of neighbours is folded by kind on a phone
  const crowd = hubs.length === 1 && edges.length > CROWD;
  return <Graph id="ego" title={title} label={label} spec={spec} own one={crowd ? hubs[0] : undefined} fold={crowd} marks={{ nodes: Object.fromEntries(hubs.map((h) => [h, ['selected']])) }} />;
}

export function Relations({ id, kind, noun = KIND[kind].label.toLowerCase(), title, label, nodes, edges }: RelationsProps & {
  id: string; kind: string; noun?: string; title: string; label: string;
}) {
  const bare = relationSpec({ nodes, edges }, { icon: KIND[kind].icon, noun });
  const alone = nodes.length - bare.nodes.length;
  if (!bare.nodes.length) return null;
  const spec = withLayouts(bare) as GraphSpec;
  const hub = [...spec.nodes].sort((a, b) => b.size - a.size || a.id.localeCompare(b.id))[0];
  return (
    <>
      <Graph id={id} title={title} label={label} spec={spec} own one={hub.id} walk />
      {alone ? <p className="-mt-2 text-sm text-gray-500 dark:text-gray-400" data-alone={alone}>
        <span lang="cs">{alone} {alone === 1 ? KIND[kind].labelCs.toLowerCase() : KIND[kind].pluralCs.toLowerCase()} {alone === 1 ? 'nesouvisí s žádným jiným a je' : 'nesouvisejí s žádným jiným a jsou'} jen v tabulce.</span>{' '}
        <span lang="en" className="text-gray-500 dark:text-gray-400">{plural(alone, noun, many(noun))} {alone === 1 ? 'relates' : 'relate'} to no other and {alone === 1 ? 'is' : 'are'} only in the table.</span>
      </p> : null}
    </>
  );
}
