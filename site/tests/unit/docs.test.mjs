// The documentation pages: src/lib/docs.mjs (slugs, front matter, link rewriting, rendering,
// search, pager) and src/lib/docs-source.mjs (the public tree in either repository). In the
// private repository, a real export proves that the docs are exactly what the public repository
// publishes, rendered the same from both trees.
import { describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import * as d from '../../src/lib/docs.mjs';
import { isPrivateRoot, publicTree, readDocs } from '../../src/lib/docs-source.mjs';

const REPO = 'https://github.com/korczis/homenet-public';

describe('names', () => {
  it('derives a slug and a page from a public path', () => {
    expect(d.docSlug('docs/publishing.md')).toBe('publishing');
    expect(d.docSlug('docs/README.md')).toBe('docs');
    expect(d.docSlug('docs/figures/README.md')).toBe('figures');
    expect(d.docSlug('site/app/[page]/README.md')).toBe('site-app-page');
    expect(d.docSlug('LICENSE.md')).toBe('license');
    expect(d.docSlug('site/CONVENTIONS.md')).toBe('site-conventions');
    expect(d.docFile('x')).toBe('docs-x.html');
    expect(d.anchorOf('The `site/` <b>folder</b>: what?')).toBe('the-site-folder-what');
  });

  it('reads front matter when there is some', () => {
    expect(d.frontmatter('---\ntitle: t\ndescription: "a: b"\n  nested\n---\n# H\n')).toEqual({ meta: { title: 't', description: 'a: b' }, body: '# H\n' });
    expect(d.frontmatter('# H\n')).toEqual({ meta: {}, body: '# H\n' });
  });
});

describe('links', () => {
  const docs = [{ path: 'site/README.md', file: 'docs-site.html' }, { path: 'docs/publishing.md', file: 'docs-publishing.html' }];
  const bySource = new Map(docs.map((x) => [x.path, x]));
  const tree = new Set(['site/README.md', 'docs/publishing.md', 'site/scripts/build.mjs', 'site/app/page.tsx', 'public/homenet.json']);
  const to = (href, from = 'site/README.md') => d.linkTarget(from, href, bySource, tree);

  it('resolves a path in the tree, or says it leaves it', () => {
    expect(d.resolvePath('site/README.md', './scripts/../app/page.tsx')).toBe('site/app/page.tsx');
    expect(d.resolvePath('site/README.md', '../../x')).toBe(null);
  });

  it('keeps a document on the site, sends any other public file to GitHub, and drops a private one', () => {
    expect(to('https://example.org/x')).toBe('https://example.org/x');
    expect(to('mailto:a@example.org')).toBe('mailto:a@example.org');
    expect(to('#here')).toBe('#here');
    expect(to('../docs/publishing.md#gates')).toBe('docs-publishing.html#gates');
    expect(to('./')).toBe('docs-site.html');
    expect(to('../site/')).toBe('docs-site.html');
    expect(to('scripts/build.mjs')).toBe(`${REPO}/blob/main/site/scripts/build.mjs`);
    expect(to('app/page.tsx#L1')).toBe(`${REPO}/blob/main/site/app/page.tsx#L1`);
    expect(to('app/')).toBe(`${REPO}/tree/main/site/app`);
    expect(to('../.ai/README.md')).toBe(null);
    expect(to('../../../outside.md')).toBe(null);
  });
});

describe('rendering', () => {
  const tree = new Set(['a/README.md', 'a/b.md', 'a/fig.svg', 'a/code.mjs']);
  const files = [
    { path: 'a/README.md', text: '---\ntitle: a\ndescription: The folder a.\naudience: readers\n---\n# a/\n\nSee [b](b.md "B doc"), [code](code.mjs), [secret](../secret.md) and [ref][r].\n\n## Same\n\n### Same\n\n#### Deep\n\n## `!!`\n\n![fig](fig.svg) ![gone](gone.svg) ![ext](https://example.org/x.png)\n\n```mermaid\ngraph LR\n  A --> B\n```\n\nAfter.\n\n```js\nlet x;\n```\n\n[r]: b.md\n' },
    { path: 'a/b.md', text: '# The B document\n\nText.\n' },
    { path: 'c.md', text: '---\ntitle: From front matter\n---\nNo heading.\n' },
    { path: 'd.md', text: '## Only a section\n' },
  ];
  const docs = d.docsModel(files, tree);
  const [readme, b] = ['a/README.md', 'a/b.md'].map((p) => docs.find((x) => x.path === p));
  const html = readme.segments.map((s) => s.html || '').join('');

  it('names, describes and orders every document', () => {
    expect(docs.map((x) => [x.path, x.slug, x.title])).toEqual([
      ['a/b.md', 'a-b', 'The B document'], ['a/README.md', 'a', 'a/'], ['c.md', 'c', 'From front matter'], ['d.md', 'd', 'd.md'],
    ].sort((x, y) => x[0].localeCompare(y[0])));
    expect(readme).toMatchObject({ description: 'The folder a.', audience: 'readers', file: 'docs-a.html' });
    expect(b).toMatchObject({ description: '', audience: '' });
    expect(() => d.docsModel([{ path: 'x/README.md', text: '' }, { path: 'x.md', text: '' }], tree)).toThrow(/two documents share the page docs-x.html/);
  });

  it('anchors every heading, lists the sections and drops the title heading', () => {
    expect(html).not.toContain('<h1');
    expect(html).toContain('<h2 id="same"><a href="#same" class="doc-anchor" aria-hidden="true" tabindex="-1">#</a>Same</h2>');
    expect(html).toContain('<h3 id="same-1">');
    expect(html).toContain('<h4 id="deep">');
    expect(readme.toc).toEqual([
      { depth: 2, id: 'same', text: 'Same' }, { depth: 3, id: 'same-1', text: 'Same' }, { depth: 2, id: 'section', text: '!!' },
    ]);
    const only = docs.find((x) => x.path === 'd.md');
    expect(only.segments[0].html).toContain('<h2 id="only-a-section">');
  });

  it('rewrites links and images, and keeps Mermaid apart', () => {
    expect(html).toContain('<a href="docs-a-b.html" title="B doc">b</a>');
    expect(html).toContain(`<a href="${REPO}/blob/main/a/code.mjs">code</a>`);
    expect(html).toContain('secret and <a href="docs-a-b.html">ref</a>');
    expect(html).toContain('<img src="https://raw.githubusercontent.com/korczis/homenet-public/main/a/fig.svg" alt="fig" loading="lazy">');
    expect(html).toContain(' gone <img src="https://example.org/x.png" alt="ext" loading="lazy">');
    expect(readme.segments.map((s) => Object.keys(s)[0])).toEqual(['html', 'mermaid', 'html']);
    expect(readme.segments[1].mermaid).toBe('graph LR\n  A --> B');
    expect(readme.segments[2].html).toContain('language-js');
    // A code block scrolls sideways, so the keyboard reaches it (axe scrollable-region-focusable).
    expect(readme.segments[2].html).toContain('<pre tabindex="0"><code class="language-js">let x;\n</code></pre>');
    const plain = d.docsModel([{ path: 'p.md', text: '```\na < b\n```\n' }], new Set(['p.md']))[0].segments[0].html;
    expect(plain).toBe('<pre tabindex="0"><code>a &lt; b\n</code></pre>\n');
  });

  it('drops a row of a generated contents table whose entry is not public, as the export does', () => {
    const text = 'x\n<!-- gen:contents:begin -->\n| [`b.md`](b.md) | ok |\n| [`gone/`](gone/README.md) | no |\n| [`up`](../../x.md) | no |\n| [`ext`](https://e.org) | ok |\n| [`code/`](code/) | no |\n<!-- gen:contents:end -->\n| [`after`](gone.md) | kept |';
    const t = new Set(['a/b.md', 'a/sub/x.md']);
    expect(d.pruneContents(text, 'a/README.md', t).split('\n').map((l) => l.split(']')[0])).toEqual([
      'x', '<!-- gen:contents:begin -->', '| [`b.md`', '| [`ext`', '<!-- gen:contents:end -->', '| [`after`',
    ]);
    expect(d.pruneContents('<!-- gen:contents:begin -->\n| [`sub/`](sub/) | ok |', 'a/README.md', t)).toContain('sub/');
  });

  it('gives each document the words a reader might search for', () => {
    const entry = docs.find((x) => x.file === 'docs-a.html');
    expect(entry.text).toContain('The folder a.');
    expect(entry.text).not.toMatch(/```|graph LR|\]\(/);
    expect(d.plainText('a <!-- c --> [b](u) `x`')).toBe('a b x');
  });
});

function write(root, files) {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

describe('the public tree', () => {
  it('reads a public checkout as it is, without build output', () => {
    const root = write(mkdtempSync(join(tmpdir(), 'pub-')), {
      'README.md': '# generated\n', 'LICENSE.md': '# Licence\n', 'docs/README.md': '# docs/\n', '.github/workflows/pages.yml': 'x',
      'site/README.md': '# site/\n', 'site/node_modules/pkg/README.md': '# dep\n', 'site/out/x.md': '# out\n',
    });
    expect(isPrivateRoot(root)).toBe(false);
    expect([...publicTree(root).keys()].sort()).toEqual(['.github/workflows/pages.yml', 'LICENSE.md', 'README.md', 'docs/README.md', 'site/README.md']);
    expect(readDocs(root).map((x) => x.path)).toEqual(['docs/README.md', 'LICENSE.md', 'site/README.md']);
  });

  it('maps the private repository onto the tree the export writes', () => {
    const root = write(mkdtempSync(join(tmpdir(), 'priv-')), {
      'inventory/hosts.yaml': 'x', 'README.md': '# private\n', 'publish/README.md': '# publish/\n', 'publish/docs/README.md': '# docs/\n',
      'publish/.gitignore': 'out\n', 'LICENSE.md': '# Licence\n', 'docs/publishing.md': '# Publishing\n', 'docs/private.md': '# no\n',
      'public/homenet.json': '{}', 'public/README.md': '# public/\n', 'public/secret.json': '{}', 'site/README.md': '# site/\n',
      'site/scripts/export-tree.mjs': '', 'site/coverage/x.md': '# no\n',
    });
    expect(isPrivateRoot(root)).toBe(true);
    const tree = publicTree(root);
    expect([...tree.keys()].sort()).toEqual([
      '.gitignore', 'LICENSE.md', 'docs/README.md', 'docs/publishing.md', 'public/README.md', 'public/homenet.json', 'site/README.md',
    ]);
    expect(tree.get('docs/README.md')).toBe('publish/docs/README.md');
    expect(tree.has('README.md')).toBe(false);
    expect(readDocs(root).map((x) => [x.path, x.title])).toEqual([
      ['docs/publishing.md', 'Publishing'], ['docs/README.md', 'docs/'], ['LICENSE.md', 'Licence'], ['public/README.md', 'public/'], ['site/README.md', 'site/'],
    ]);
  });

  const root = join(process.cwd(), '..');
  it.runIf(isPrivateRoot(root) && existsSync(join(process.cwd(), 'scripts/export-tree.mjs')))(
    'renders exactly the documents a real export publishes, the same from both trees', async () => {
      const { exportTree } = await import('../../scripts/export-tree.mjs');
      const out = mkdtempSync(join(tmpdir(), 'export-docs-'));
      try {
        exportTree(out, root);
        const generated = (p) => p === 'README.md' || p.startsWith('docs/figures/') && p.endsWith('.svg');
        const keys = (t) => [...t.keys()].filter((p) => !generated(p)).sort();
        expect(keys(publicTree(root))).toEqual(keys(publicTree(out)));
        const strip = (docs) => docs.map(({ path, slug, title, description, segments, toc }) => ({ path, slug, title, description, segments, toc }));
        expect(strip(readDocs(root))).toEqual(strip(readDocs(out)));
      } finally {
        rmSync(out, { recursive: true, force: true });
      }
    },
  );
});

describe('the document page', () => {
  it('says so when a document has no sections, and names no audience it lacks', async () => {
    const { createElement: h } = await import('react');
    const { renderToStaticMarkup } = await import('react-dom/server');
    const { Doc, docMeta } = await import('../../components/pages/docs/Doc.tsx');
    const { entities } = await import('../../src/lib/routes.mjs');
    const docs = d.docsModel([{ path: 'x.md', text: 'Just text.\n' }], new Set(['x.md']));
    const data = { hosts: [], links: [], dns: { resolvers: [], views: [], zone: 'z' } };
    const site = { docs, index: entities(data, { repos: [] }, docs) };
    const markup = renderToStaticMarkup(h(Doc, { site, slug: 'x' }));
    expect(markup).toContain('Žádné oddíly / No sections');
    expect(markup).not.toContain('For .');
    expect(docMeta(site, 'x')).toMatchObject({
      title: 'x.md', lead: 'x.md in the public repository.', pager: { prev: null, next: null }, kindLabel: 'Document',
      crumbs: [{ title: 'Documents', href: 'documents.html' }, { title: 'x.md' }],
    });
  });
});

describe('glossary terms in the documents', () => {
  const glossary = [
    { id: 'inventory', term: 'inventory', aliases: ['hosts.yaml'], definition: 'The "one" file.' },
    { id: 'derived', term: 'derived', aliases: ['generated'], definition: 'Built & checked.' },
    { id: 'derived-file', term: 'derived file', aliases: [], definition: 'A derived output.' },
  ];
  const text = [
    '# Title with inventory',
    '',
    '## The inventory section',
    '',
    'The inventory and the inventory again; it is generated & **derived** from [the inventory](x.md) and `inventory`.',
    '',
    'A derived file wins over derived.',
    '',
    '- the inventory in a list',
    '- a <b>hosts.yaml</b> line',
    '',
    '> quoted inventory',
    '',
    '| head inventory | b |',
    '|---|---|',
    '| inventory | derived |',
    '',
    'Plain text with nothing.',
  ].join('\n');
  const html = (g) => d.docsModel([{ path: 'x.md', text }], new Set(['x.md']), g)[0]
    .segments.map((s) => s.html).join('');
  const linked = (h, id) => (h.match(new RegExp(`href="term-${id}\\.html"`, 'g')) || []).length;

  it('links each term at its first mention in a block, with its definition as the title', () => {
    const h = html(glossary);
    const para = /<p>The [^]*?<\/p>/.exec(h)[0];
    expect(linked(para, 'inventory')).toBe(1);
    expect(para).toContain('<a href="term-inventory.html" class="term-link" title="The &quot;one&quot; file.">inventory</a> and the inventory again');
    expect(para).toContain('<a href="term-derived.html" class="term-link" title="Built &amp; checked.">generated</a> &amp; <strong>derived</strong>');
    expect(para).toContain('<a href="docs-x.html">the inventory</a>');
    expect(para).toContain('<code>inventory</code>');
  });

  it('prefers the longer of two terms at one place, and links a term inside emphasis', () => {
    const h = html(glossary);
    expect(/<p>A [^]*?<\/p>/.exec(h)[0]).toBe('<p>A <a href="term-derived-file.html" class="term-link" title="A derived output.">derived file</a> wins over <a href="term-derived.html" class="term-link" title="Built &amp; checked.">derived</a>.</p>');
    const strong = d.docsModel([{ path: 'y.md', text: 'It is **derived**.\n' }], new Set(['y.md']), glossary)[0].segments[0].html;
    expect(strong).toBe('<p>It is <strong><a href="term-derived.html" class="term-link" title="Built &amp; checked.">derived</a></strong>.</p>\n');
  });

  it('links in list items, quotes and table cells, never in headings', () => {
    const h = html(glossary);
    expect(h).toContain('<li>the <a href="term-inventory.html"');
    expect(h).toContain('<li>a <b><a href="term-inventory.html" class="term-link" title="The &quot;one&quot; file.">hosts.yaml</a></b> line</li>');
    expect(/<blockquote>[^]*?<\/blockquote>/.exec(h)[0]).toContain('term-inventory.html');
    expect(linked(/<table>[^]*?<\/table>/.exec(h)[0], 'inventory')).toBe(2);
    expect(/<h2[^]*?<\/h2>/.exec(h)[0]).not.toContain('term-link');
    expect(h).not.toContain('Title with');
  });

  it('links nothing without a glossary', () => {
    expect(html([])).not.toContain('term-link');
    expect(d.linkTerms([{ type: 'codespan', raw: '`x`', text: 'x' }], glossary)).toEqual([{ type: 'codespan', raw: '`x`', text: 'x' }]);
    // Text marked already escaped (inside raw HTML) is linked as it is, not escaped twice.
    expect(d.linkTerms([{ type: 'text', raw: 'a &amp; inventory', text: 'a &amp; inventory', escaped: true }], glossary).map((t) => t.text))
      .toEqual(['a &amp; ', '<a href="term-inventory.html" class="term-link" title="The &quot;one&quot; file.">inventory</a>']);
  });

  it('reads the glossary of the tree\'s public data', () => {
    const root = write(mkdtempSync(join(tmpdir(), 'pub-')), {
      'public/homenet.json': JSON.stringify({ glossary }), 'docs/a.md': '# A\n\nThe inventory.\n',
    });
    expect(readDocs(root)[0].segments[0].html).toContain('href="term-inventory.html"');
    const bare = write(mkdtempSync(join(tmpdir(), 'pub-')), { 'public/homenet.json': '{}', 'docs/a.md': '# A\n\nThe inventory.\n' });
    expect(readDocs(bare)[0].segments[0].html).not.toContain('term-link');
  });
});
