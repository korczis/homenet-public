// The site's data at build time (server components only): the public data with its schema
// checked, the entity index, the route table, the sidebar's navigation and the build stamp.
// Read once per build worker; every page and the layout share it.
import { entities, counts, KINDS, KIND } from './lib/routes.mjs';
import { commitOf, readData, rootOf } from './lib/source.mjs';
import { readDocs } from './lib/docs-source.mjs';
import { GROUPS, PAGES, pageById, routeTable } from './lib/site.mjs';

export type Entity = ReturnType<typeof entities> extends Map<string, infer E> ? E : never;

function load(root = rootOf()) {
  const { data, eco, script } = readData(root);
  const index = entities(data, eco);
  const docs = readDocs(root);
  const n = counts(index);
  const hosts = [...index.values()].filter((e) => e.kind === 'host').map((e) => ({ id: e.id, file: e.file }));
  const nav = {
    groups: GROUPS.map((g) => ({ title: g.title, pages: g.pages.map((id) => pageById(id)!) })),
    pages: PAGES,
    kinds: KINDS.map((k) => ({ kind: k.kind, plural: k.plural, index: k.index, icon: k.icon, count: n[k.kind] })),
    hosts,
    docs: docs.map((d) => ({ slug: d.slug, file: d.file, title: d.title })),
  };
  const built = { schema: data.schema as string, commit: commitOf(process.env, root) as string };
  const routes = routeTable(index, docs);
  // fileHref (src/lib/links.mjs) checks every address against these files while pages render.
  (globalThis as Record<symbol, unknown>)[Symbol.for('homenet.routeFiles')] = new Set(routes.map((r) => r.file));
  return { data, eco, script, index, docs, routes, nav, built, KIND };
}

let cached: ReturnType<typeof load> | null = null;

export function site() {
  cached = cached || load();
  return cached;
}

export type Site = ReturnType<typeof load>;
export type Nav = Site['nav'];
