// A catalogue page (machines.html, links.html, ...): every entity of one kind in one searchable,
// sortable Flowbite Pro table, each row linking to the entity's page, its prose with the glossary
// linked.
import { RELATION_KINDS, catalogue, relationGraph } from '../../src/lib/routes.mjs';
import type { Site } from '../../src/data';
import { Sections } from '../sections/Sections';

export function Catalogue({ site, kind }: { site: Site; kind: string }) {
  const graph = RELATION_KINDS.includes(kind) ? [relationGraph(site.data, site.index, kind)] : [];
  return <Sections specs={[...graph, catalogue(site.index, kind, undefined, site.data.glossary || [])]} />;
}
