// The information-architecture gates (owner, 2026-12-18): every routed page is detailed, not a
// stub, and every badge, label and heading that names an entity or a collection is a link to
// it. Pure: the route index and the data come in, findings go out; scripts/ia-gate.mjs reads
// the export and the baselines (tests/unit/baselines/) and refuses a new finding or a stale
// baseline entry, so each baseline only shrinks.
import { COMPOSE, KINDS } from './routes.mjs';

// The fewest data-derived sections a page must show to be a detailed page.
export const MIN_DETAIL = 3;

// The content each section component carries; a section without any is empty. Actions are
// left out: they lead elsewhere, they tell nothing about the entity.
const CONTENT = { facts: 'rows', stats: 'items', badges: 'items', table: 'rows', ego: 'edges', graph: 'nodes', hops: 'series', bars: 'items' };

// The sections of a page spec that show something about the entity.
export const detailSections = (specs) => specs.filter((s) => CONTENT[s.component] && (s[CONTENT[s.component]] || []).length > 0);

// How detailed an entity's page is: the number of its non-empty data-derived sections, as
// components/pages/Entity.tsx composes them. A document's page is the document itself,
// detailed when it has any content.
export function pageDetail(e, data, index, eco) {
  if (e.kind === 'doc') return e.text && e.text.trim() ? MIN_DETAIL : 0;
  return detailSections(COMPOSE[e.kind](e, data, index, eco)).length;
}

// Every page that is still a stub, as sorted `kind:id` keys.
export const stubPages = (data, index, eco) => [...index.values()]
  .filter((e) => pageDetail(e, data, index, eco) < MIN_DETAIL)
  .map((e) => `${e.kind}:${e.id}`)
  .sort();

// What a check found against its baseline: the findings the baseline lacks (new, refused) and
// the baseline entries no longer found (stale, refused until removed).
export function againstBaseline(found, baseline) {
  const now = new Set(found);
  const was = new Set(baseline);
  return { added: [...now].filter((x) => !was.has(x)).sort(), stale: [...was].filter((x) => !now.has(x)).sort() };
}

// Counts of `kind:...` keys (or of any keys by a function), by kind, sorted by kind.
export function countBy(keys, kindOf = (k) => k.split(':')[0]) {
  const out = {};
  for (const k of keys) out[kindOf(k)] = (out[kindOf(k)] || 0) + 1;
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
}

// ---------- unlinked mentions in the built pages ----------

// Every name a reader could expect to click: each entity's title and each collection's plural,
// with the pages it may link to and the kind it is of.
export function linkableNames(index) {
  const names = new Map();
  const add = (text, file, kind) => {
    const n = names.get(text) || names.set(text, { files: new Set(), kinds: new Set() }).get(text);
    n.files.add(file);
    n.kinds.add(kind);
  };
  for (const e of index.values()) add(e.title, e.file, e.kind);
  for (const k of KINDS) add(k.plural, k.index, 'collection');
  return names;
}

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const RAW = new Set(['script', 'style', 'template', 'noscript']);
const ENTITY = { amp: '&', lt: '<', gt: '>', quot: '"', '#x27': "'", '#39': "'", nbsp: ' ' };
const decode = (s) => s.replace(/&(amp|lt|gt|quot|#x27|#39|nbsp);/g, (_, e) => ENTITY[e]);

// The element tree of a React-written page (well formed): { tag, attrs, children, parent };
// a text node is a string. Scripts, styles and templates are dropped.
export function parse(html) {
  const root = { tag: '#root', attrs: {}, children: [], parent: null };
  let at = root;
  const re = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>|([^<]+)/g;
  let m;
  while ((m = re.exec(html))) {
    if (m[5] !== undefined) { at.children.push(decode(m[5])); continue; }
    if (m[2] === undefined) continue;
    const tag = m[2].toLowerCase();
    if (m[1]) {
      let n = at;
      while (n !== root && n.tag !== tag) n = n.parent;
      if (n !== root) at = n.parent;
      continue;
    }
    const attrs = {};
    for (const a of m[3].matchAll(/([^\s=]+)(?:="([^"]*)")?/g)) attrs[a[1].toLowerCase()] = a[2] === undefined ? '' : decode(a[2]);
    const el = { tag, attrs, children: [], parent: at };
    at.children.push(el);
    if (RAW.has(tag)) {
      const end = html.indexOf(`</${tag}`, re.lastIndex);
      re.lastIndex = end < 0 ? html.length : end;
      continue;
    }
    if (!m[4] && !VOID.has(tag)) at = el;
  }
  return root;
}

// Hidden from a sighted reader: screen-reader-only text, aria-hidden and hidden elements.
const hidden = (el) => el.attrs['aria-hidden'] === 'true' || 'hidden' in el.attrs || /(^|\s)sr-only(\s|$)/.test(el.attrs.class || '');

// The text a sighted reader sees in an element, whitespace collapsed.
export function visibleText(el) {
  const walk = (n) => (typeof n === 'string' ? n : hidden(n) ? '' : n.children.map(walk).join(''));
  return walk(el).replace(/\s+/g, ' ').trim();
}

// The page a link leads to, as the export names it: the last path segment, without query or
// fragment ('/homenet-public/host-core.html?x#y' -> 'host-core.html').
export const target = (href) => (href || '').replace(/[?#].*$/, '').split('/').pop();

// The elements a reader reads as a label or a heading.
const LABEL = new Set(['h2', 'h3', 'dt', 'th', 'td', 'span']);

// A `lang` span is one half of a bilingual block (components/ui/Bi.tsx): the Czech or the English
// of a label whose two languages sit side by side. It is not a label on its own — its parent (the
// dt, th, badge or heading) is read as the whole label — so the mention scan skips it, or it would
// read "Watchdog" (the English half of "Hlídač / Watchdog") as an unlinked mention of its own.
const isLangSpan = (el) => el.tag === 'span' && 'lang' in el.attrs;

// Every badge, label and heading of a page that names an entity or a collection (its whole
// text) and is not a link, as sorted `page\ttext` keys. It is a link when it sits inside an
// anchor, or holds one that carries its whole text; an anchor to another page (the brand to the
// home page, a machine to its place on the network map) is a deliberate link and counts. The
// page's own entity or collection is never an offence.
export function unlinkedMentions(html, page, names) {
  const found = new Set();
  const isLink = (el) => el.tag === 'a' && 'href' in el.attrs;
  const inLink = (el) => {
    for (let n = el; n; n = n.parent) if (isLink(n)) return true;
    return false;
  };
  const holdsLink = (el, text) => el.children.some((c) => typeof c !== 'string'
    && ((isLink(c) && visibleText(c) === text) || holdsLink(c, text)));
  const visit = (el) => {
    if (typeof el === 'string' || hidden(el)) return;
    if (LABEL.has(el.tag) && !isLangSpan(el)) {
      const text = visibleText(el);
      const n = names.get(text);
      if (n && !n.files.has(page) && !inLink(el) && !holdsLink(el, text)) found.add(`${page}\t${text}`);
    }
    el.children.forEach(visit);
  };
  visit(parse(html));
  return [...found].sort();
}

// The kind of thing a `page\ttext` finding names (its first kind when a title is shared).
export const mentionKind = (names) => (k) => [...names.get(k.split('\t')[1]).kinds][0];
