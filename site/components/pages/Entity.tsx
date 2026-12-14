// An entity page (host-core.html, alert-....html, ...): the sections its kind composes
// (COMPOSE in src/lib/routes.mjs), rendered by the data-driven section components.
import { COMPOSE } from '../../src/lib/routes.mjs';
import type { Spec } from '../sections/Sections';
import type { Entity as E, Site } from '../../src/data';
import { Sections } from '../sections/Sections';

export function Entity({ site, entity }: { site: Site; entity: E }) {
  const compose = (COMPOSE as Record<string, (...args: unknown[]) => Spec[]>)[entity.kind];
  return <Sections specs={compose(entity, site.data, site.index, site.eco)} />;
}
