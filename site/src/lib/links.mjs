// The one link layer of the site. Every internal address a component writes comes from here:
// a story page by its id (pageHref), any other route file (fileHref), or an entity through
// linkTo() (routes.mjs). A literal `href="x.html"` in a component is refused by a unit test
// (tests/unit/links.test.mjs), so a renamed page or a typo fails the tests, never a reader.
//
// fileHref checks its file against the route table. At build time the data layer (src/data.ts)
// publishes the table's files under the global key below, so the check is exact while a page is
// rendered (the server components and the server render of the client ones run in the same
// build worker); a missing file fails `next build`. In the browser, where the table is not
// loaded, it checks the shape of a route: a story page, a catalogue, `<kind>-<id>.html` of a
// known kind, or `docs-<slug>.html`. Pure; runs in Node and the browser.
// deploy.mjs first: site.mjs calls siteUrl() while it loads, inside the import cycle.
import { PAGES_URL } from './deploy.mjs';
import { PAGES } from './site.mjs';
import { KINDS, file, key, linkTo } from './routes.mjs';

export { file, linkTo };

const ROUTE_FILES = Symbol.for('homenet.routeFiles');

// "?a=1&b=x,y" from an object or URLSearchParams; empty values (undefined, null, '', []) are
// dropped, a list is joined with commas, and nothing at all gives ''.
function search(query) {
  const q = new URLSearchParams();
  const entries = query instanceof URLSearchParams ? [...query] : Object.entries(query || {});
  for (const [k, v] of entries) {
    const text = Array.isArray(v) ? v.join(',') : v === undefined || v === null ? '' : String(v);
    if (text !== '') q.set(k, text);
  }
  const s = q.toString();
  return s ? `?${s}` : '';
}

// Whether a file is a route: exactly, when the build has published the table; else by shape.
function isRoute(f) {
  const table = globalThis[ROUTE_FILES];
  if (table) return table.has(f);
  if (PAGES.some((p) => p.file === f) || KINDS.some((k) => k.index === f)) return true;
  return /^docs-[a-z0-9-]+\.html$/.test(f) || KINDS.some((k) => f.startsWith(`${k.prefix || k.kind}-`) && f.endsWith('.html'));
}

// A story page of PAGES by its id, with an optional query.
export function pageHref(id, query) {
  const page = PAGES.find((p) => p.id === id);
  if (!page) throw new Error(`pageHref: no story page "${id}"; known: ${PAGES.map((p) => p.id).join(', ')}`);
  return `${page.file}${search(query)}`;
}

// Any route file (a catalogue, an entity, a document), with an optional query.
export function fileHref(f, query) {
  if (!isRoute(f)) throw new Error(`fileHref: "${f}" is not a file of the route table`);
  return `${f}${search(query)}`;
}

// The file of one entity's page; throws when the index has no such entity, so a stale name in a
// page fails the build instead of writing an `undefined` address.
export function entityFile(index, kind, id) {
  const e = index.get(key(kind, id));
  if (!e) throw new Error(`entityFile: no ${kind} "${id}" in the entity index`);
  return e.file;
}

// The absolute address of a route file (the index is the site's root), checked like fileHref.
export function canonical(f, query) {
  const rel = fileHref(f, query);
  return `${PAGES_URL}${rel.startsWith('index.html') ? rel.slice('index.html'.length) : rel}`;
}

// The absolute address of a story page by its id.
export const pageUrl = (id, query) => canonical(pageHref(id).replace(/\?.*$/, ''), query);

// The absolute address of a served file that is not a page (api/, data/, llms.txt, install.sh);
// '' is the site's root. A page goes through canonical() or pageUrl(), so this refuses .html.
export function siteUrl(path = '') {
  if (/\.html(\?|#|$)/.test(path)) throw new Error(`siteUrl: "${path}" is a page; use canonical() or pageUrl()`);
  return `${PAGES_URL}${path}`;
}
