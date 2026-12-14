// A catalogue page (machines.html, links.html, ...): every entity of one kind in one searchable,
// sortable Flowbite Pro table, each row linking to the entity's page.
import { catalogue } from '../../src/lib/routes.mjs';
import type { Site } from '../../src/data';
import { Sections } from '../sections/Sections';

export function Catalogue({ site, kind }: { site: Site; kind: string }) {
  return <Sections specs={[catalogue(site.index, kind)]} />;
}
