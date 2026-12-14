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
import { PAGES } from './site.mjs';
import { KINDS, file, linkTo } from './routes.mjs';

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
  return /^docs-[a-z0-9-]+\.html$/.test(f) || KINDS.some((k) => f.startsWith(`${k.kind}-`) && f.endsWith('.html'));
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
