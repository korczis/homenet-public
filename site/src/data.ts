// The site's data at build time (server components only): the public data with its schema
// checked, the entity index, the route table, the sidebar's navigation and the build stamp.
// Read once per build worker; every page and the layout share it.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { entities, counts, KINDS, KIND } from './lib/routes.mjs';
import { commitOf, readData, rootOf } from './lib/source.mjs';
import { readDocs } from './lib/docs-source.mjs';
import { GROUPS, PAGES, pageById, routeTable } from './lib/site.mjs';

export type Entity = ReturnType<typeof entities> extends Map<string, infer E> ? E : never;

function load(root = rootOf()) {
  const { data, eco, script } = readData(root);
  const docs = readDocs(root);
  const index = entities(data, eco, docs);
  const n = counts(index);
  const hosts = [...index.values()].filter((e) => e.kind === 'host').map((e) => ({ id: e.id, file: e.file }));
  const nav = {
    groups: GROUPS.map((g) => ({ title: g.title, pages: g.pages.map((id) => pageById(id)!) })),
    pages: PAGES,
    kinds: KINDS.map((k) => ({ kind: k.kind, prefix: (k as { prefix?: string }).prefix, plural: k.plural, index: k.index, icon: k.icon, count: n[k.kind] })),
    hosts,
    docs: [...index.values()].filter((e) => e.kind === 'doc').map((e) => ({ slug: e.id, file: e.file, title: e.title })),
  };
  const built = { schema: data.schema as string, commit: commitOf(process.env, root) as string };
  const routes = routeTable(index);
  // fileHref (src/lib/links.mjs) checks every address against these files while pages render.
  (globalThis as Record<symbol, unknown>)[Symbol.for('homenet.routeFiles')] = new Set(routes.map((r) => r.file));
  // The feature existence matrix, judged by scripts/features.mjs (features.html renders it).
  const features = JSON.parse(readFileSync(join(root, 'site/features.json'), 'utf8'));
  return { data, eco, script, index, docs, routes, nav, built, KIND, features };
}

let cached: ReturnType<typeof load> | null = null;

export function site() {
  cached = cached || load();
  return cached;
}

export type Site = ReturnType<typeof load>;
export type Nav = Site['nav'];
