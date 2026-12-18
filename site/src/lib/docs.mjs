// The documentation the public repository publishes, as site pages: one page per Markdown file of
// the public tree (src/lib/docs-source.mjs lists them), rendered at build time by marked with
// anchored headings, an on-page table of contents, relative links rewritten to site routes (or
// to the file on GitHub, or to plain text when the file is not public), glossary terms linked to
// their pages at their first mention in each block, and Mermaid blocks kept apart for
// components/viz/Mermaid.client.tsx. Pure: the caller gives the files, the tree and the glossary.
import { Marked, Renderer } from 'marked';
import { RAW, blob, tree as folder } from './deploy.mjs';
import { file, firstTerm } from './routes.mjs';

// 'docs/publishing.md' -> 'publishing', 'site/app/README.md' -> 'site-app', 'LICENSE.md' -> 'license'.
export function docSlug(path) {
  const bare = path.replace(/\.md$/i, '').replace(/(^|\/)README$/i, '').replace(/^docs\/(?=.)/, '');
  return bare.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
// A document is an entity of the kind `doc`; its page is named by routes.mjs (docs-<slug>.html).
export const docFile = (slug) => file('doc', slug);
export const anchorOf = (text) => text.toLowerCase().replace(/<[^>]+>/g, '').replace(/[^a-z0-9 -]/g, '').trim().replace(/\s+/g, '-');

// Front matter (title, description, audience) and the body after it.
export function frontmatter(text) {
  const m = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (!m) return { meta: {}, body: text };
  const meta = Object.fromEntries(m[1].split('\n').filter((l) => /^[a-z_]+:/i.test(l)).map((l) => {
    const i = l.indexOf(':');
    return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"(.*)"$/, '$1')];
  }));
  return { meta, body: text.slice(m[0].length) };
}

// A path relative to a document, resolved in the public tree; null when it leaves the tree.
export function resolvePath(from, href) {
  const parts = from.split('/').slice(0, -1);
  for (const seg of href.split('/')) {
    if (seg === '..') { if (!parts.length) return null; parts.pop(); } else if (seg && seg !== '.') parts.push(seg);
  }
  return parts.join('/');
}

// Where a link of a document leads on the site: another document's page, the file or folder on
// GitHub, or nowhere (null: the text stays, as the export's pruneLinks does for a private file).
export function linkTarget(from, href, bySource, tree) {
  if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('#')) return href;
  const [path, hash = ''] = href.split('#');
  const target = resolvePath(from, path);
  if (target === null) return null;
  const anchor = hash ? `#${hash}` : '';
  const doc = bySource.get(target) || bySource.get(`${target}/README.md`.replace(/^\//, ''));
  if (doc) return `${doc.file}${anchor}`;
  if (tree.has(target)) return blob(`${target}${anchor}`);
  if ([...tree].some((f) => f.startsWith(`${target}/`))) return folder(target);
  return null;
}

// A folder's guide is named by its folder in the public tree; any other document by its heading.
function title(body, meta, path) {
  if (/(^|\/)README\.md$/.test(path)) return `${path.replace(/\/?README\.md$/, '')}/`;
  const h1 = /^#\s+(.+)$/m.exec(body);
  return h1 ? h1[1].replace(/`/g, '').trim() : meta.title || path;
}

// A row of a generated contents table whose entry is not in the public tree is dropped, as the
// export's pruneLinks drops it (a link elsewhere becomes text when it is rendered).
export function pruneContents(text, path, tree) {
  let inContents = false;
  return text.split('\n').filter((line) => {
    if (line.includes('gen:contents:begin')) inContents = true;
    if (line.includes('gen:contents:end')) inContents = false;
    if (!inContents || !line.startsWith('| [')) return true;
    return ![...line.matchAll(/\]\(([^)\s#]+)/g)].some(([, href]) => {
      if (/^[a-z]+:/i.test(href)) return false;
      const target = resolvePath(path, href.replace(/\/$/, ''));
      return target === null || (!tree.has(target) && ![...tree].some((f) => f.startsWith(`${target}/`)));
    });
  }).join('\n');
}

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// A glossary term's first mention in one block of prose, as a link to the term's page. A block is
// a paragraph, a list item's text or a table cell; headings, links and code are never touched, and
// a term already linked in the block stays text. `inline` is marked's inline tokens of the block.
export function linkTerms(inline, glossary) {
  const done = new Set();
  const split = (t) => {
    const hit = firstTerm(t.text, glossary, done);
    if (!hit) return [t];
    const { term: g, index, word } = hit;
    done.add(g.id);
    const before = t.text.slice(0, index);
    const after = { ...t, raw: t.text.slice(index + word.length), text: t.text.slice(index + word.length) };
    const a = `<a href="${file('term', g.id)}" class="term-link" title="${esc(g.definition)}">${t.escaped ? word : esc(word)}</a>`;
    return [...(before ? [{ ...t, raw: before, text: before }] : []), { type: 'html', raw: a, text: a, block: false }, ...(after.text ? split(after) : [])];
  };
  const visit = (tokens) => tokens.flatMap((t) => {
    if (t.type === 'text' && !t.tokens) return split(t);
    if (['strong', 'em', 'del', 'text'].includes(t.type) && t.tokens) return [{ ...t, tokens: visit(t.tokens) }];
    return [t];
  });
  return visit(inline);
}

// Every block of prose in a document's tokens, with its glossary terms linked (linkTerms).
function linkBlocks(tokens, glossary) {
  for (const t of tokens) {
    if (t.type === 'paragraph' || (t.type === 'text' && t.tokens)) t.tokens = linkTerms(t.tokens, glossary);
    else if (t.type === 'blockquote') linkBlocks(t.tokens, glossary);
    else if (t.type === 'list') for (const item of t.items) linkBlocks(item.tokens, glossary);
    else if (t.type === 'table') for (const c of [...t.header, ...t.rows.flat()]) c.tokens = linkTerms(c.tokens, glossary);
  }
}

// Render one document: the HTML in segments (Mermaid blocks apart) and its table of contents.
// `glossary` is the public data's glossary: each term links at its first mention in a block.
export function renderDoc(doc, bySource, tree, glossary = []) {
  const toc = [];
  const used = new Map();
  const marked = new Marked({
    renderer: {
      heading({ tokens, depth, text }) {
        const base = anchorOf(text) || 'section';
        const n = used.get(base) || 0;
        used.set(base, n + 1);
        const id = n ? `${base}-${n}` : base;
        const inner = this.parser.parseInline(tokens);
        if (depth === 2 || depth === 3) toc.push({ depth, id, text: inner.replace(/<[^>]+>/g, '') });
        return `<h${depth} id="${id}"><a href="#${id}" class="doc-anchor" aria-hidden="true" tabindex="-1">#</a>${inner}</h${depth}>\n`;
      },
      link({ href, title: t, tokens }) {
        const inner = this.parser.parseInline(tokens);
        const to = linkTarget(doc.path, href, bySource, tree);
        return to === null ? inner : `<a href="${to}"${t ? ` title="${t}"` : ''}>${inner}</a>`;
      },
      // A code block scrolls sideways, so a keyboard must reach it (axe scrollable-region-focusable):
      // marked's own block, made focusable.
      code(token) {
        return Renderer.prototype.code.call(this, token).replace(/^<pre>/, '<pre tabindex="0">');
      },
      image({ href, text }) {
        if (/^[a-z]+:/i.test(href)) return `<img src="${href}" alt="${text}" loading="lazy">`;
        const target = resolvePath(doc.path, href);
        return target !== null && tree.has(target) ? `<img src="${RAW}/${target}" alt="${text}" loading="lazy">` : text;
      },
    },
  });
  const tokens = marked.lexer(doc.body);
  const body = tokens.filter((t, i) => !(i === tokens.findIndex((x) => x.type === 'heading') && t.depth === 1));
  if (glossary.length) linkBlocks(body, glossary);
  const segments = [];
  let group = [];
  const flush = () => {
    if (!group.length) return;
    segments.push({ html: marked.parser(Object.assign(group, { links: tokens.links })) });
    group = [];
  };
  for (const t of body) {
    if (t.type === 'code' && t.lang === 'mermaid') { flush(); segments.push({ mermaid: t.text }); } else group.push(t);
  }
  flush();
  return { segments, toc };
}

// The words a reader might search for: the description and the text, without Markdown marks.
export const plainText = (body) => body.replace(/```[\s\S]*?```/g, ' ').replace(/<!--[\s\S]*?-->/g, ' ')
  .replace(/\]\([^)]*\)/g, ' ').replace(/[#*`|>[\]_]/g, ' ').replace(/\s+/g, ' ').trim();

// Every document, by public path: slug, page, title, description, audience, the words a reader
// might search for (`text`, data/search.json) and its rendering.
// `files` are { path, text } with public paths; `tree` is every public path of the tree;
// `glossary` the public data's terms, linked where the documents mention them.
export function docsModel(files, tree, glossary = []) {
  const docs = [...files].sort((a, b) => a.path.localeCompare(b.path)).map(({ path, text }) => {
    const { meta, body } = frontmatter(pruneContents(text, path, tree));
    const slug = docSlug(path);
    return {
      path, slug, file: docFile(slug), title: title(body, meta, path), body,
      description: meta.description || '', audience: meta.audience || '',
      text: `${path} ${meta.description || ''} ${plainText(body)}`.slice(0, 8000),
    };
  });
  const slugs = new Set();
  for (const d of docs) {
    if (slugs.has(d.slug)) throw new Error(`two documents share the page ${d.file}`);
    slugs.add(d.slug);
  }
  const bySource = new Map(docs.map((d) => [d.path, d]));
  return docs.map((d) => ({ ...d, ...renderDoc(d, bySource, tree, glossary) }));
}
