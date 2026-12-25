// An entity page (host-core.html, alert-....html, ...): the sections its kind composes
// (COMPOSE in src/lib/routes.mjs), rendered by the data-driven section components, with the
// glossary linked in every plain-text fact (linkFacts) and every title or label that names a
// collection linked to its catalogue (linkHeadings).
import { COMPOSE, linkFacts, linkHeadings } from '../../src/lib/routes.mjs';
import type { Spec } from '../sections/Sections';
import type { Entity as E, Site } from '../../src/data';
import { Sections } from '../sections/Sections';

export function Entity({ site, entity }: { site: Site; entity: E }) {
  const compose = (COMPOSE as Record<string, (...args: unknown[]) => Spec[]>)[entity.kind];
  const self = entity.kind === 'term' ? entity.id : undefined;
  return <Sections specs={linkHeadings(linkFacts(compose(entity, site.data, site.index, site.eco), site.data.glossary || [], self))} />;
}
