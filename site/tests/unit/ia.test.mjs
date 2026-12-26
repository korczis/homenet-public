// The information-architecture gates (src/lib/ia.mjs, scripts/ia-gate.mjs): no new stub page
// and no new unlinked badge, label or heading, each held against a baseline that only shrinks
// (tests/unit/baselines/). The stub gate runs here on the real data; the mention gate runs on
// the export in `yarn verify:build`, and on a written export here.
import { describe, expect, it } from 'vitest';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import * as ia from '../../src/lib/ia.mjs';
import * as g from '../../scripts/ia-gate.mjs';
import { entities, KINDS } from '../../src/lib/routes.mjs';
import { routeTable } from '../../src/lib/site.mjs';
import { readDocs } from '../../src/lib/docs-source.mjs';

const read = (f) => JSON.parse(readFileSync(new URL(`../../../public/${f}`, import.meta.url), 'utf8'));
const data = read('homenet.json');
const eco = read('ecosystem.json');
const root = new URL('../../..', import.meta.url).pathname;
const index = entities(data, eco, readDocs(root));
const baseline = (f) => JSON.parse(readFileSync(new URL(`baselines/${f}`, import.meta.url), 'utf8')).entries;

describe('detail', () => {
  it('counts the sections that show something, never the actions', () => {
    const specs = [
      { component: 'facts', rows: [['a', 'b']] }, { component: 'stats', items: [] }, { component: 'badges', items: ['x'] },
      { component: 'actions', items: [{ text: 't', href: 'h' }] }, { component: 'table', rows: [] }, { component: 'ego', edges: [{}] },
      { component: 'graph', nodes: [] }, { component: 'hops', series: [{}] }, { component: 'bars' },
    ];
    expect(ia.detailSections(specs).map((s) => s.component)).toEqual(['facts', 'badges', 'ego', 'hops']);
  });

  it('measures a page by what its kind composes; a document by its text', () => {
    expect(ia.pageDetail(index.get('host:core'), data, index, eco)).toBeGreaterThanOrEqual(ia.MIN_DETAIL);
    expect(ia.pageDetail({ kind: 'doc', text: 'words' }, data, index, eco)).toBe(ia.MIN_DETAIL);
    expect(ia.pageDetail({ kind: 'doc', text: '  ' }, data, index, eco)).toBe(0);
    expect(ia.pageDetail({ kind: 'doc' }, data, index, eco)).toBe(0);
  });

  it('refuses a new stub page, and a baselined page that is no longer one', () => {
    const { added, stale } = ia.againstBaseline(ia.stubPages(data, index, eco), baseline(g.STUBS));
    expect(added, 'new stub pages: give them three data-derived sections').toEqual([]);
    expect(stale, 'pages no longer stubs: remove them from tests/unit/baselines/stub-pages.json').toEqual([]);
  });

  it('compares with a baseline both ways and counts by kind', () => {
    expect(ia.againstBaseline(['b', 'a', 'c'], ['c', 'd'])).toEqual({ added: ['a', 'b'], stale: ['d'] });
    expect(ia.countBy(['link:x', 'adr:1', 'link:y'])).toEqual({ adr: 1, link: 2 });
    expect(ia.countBy(['p\tA', 'q\tB'], (k) => k.split('\t')[1])).toEqual({ A: 1, B: 1 });
  });
});

describe('unlinked mentions', () => {
  const names = ia.linkableNames(index);

  it('knows every entity title and every collection, with their pages', () => {
    expect([...names.get('core').files]).toContain('host-core.html');
    expect([...names.get(KINDS[0].plural).kinds]).toEqual(['collection']);
    expect(names.get('Links').files.has('links.html')).toBe(true);
  });

  it('parses a React page: comments, scripts, void and self-closed elements, stray ends, entities', () => {
    const doc = ia.parse('<!-- c --><div id="a" hidden><br><img src="x"/><p>A &amp; B&nbsp;&#x27;&#39;&quot;&lt;&gt;</p></span><script>if (a<b) {}</script><style>p{}</style></div><b>x</b>');
    const [div, b] = doc.children;
    expect(div.attrs).toEqual({ id: 'a', hidden: '' });
    expect(div.children.map((c) => c.tag)).toEqual(['br', 'img', 'p', 'script', 'style']);
    expect(div.children[2].children).toEqual(['A & B \'\'"<>']);
    expect(div.children[3].children).toEqual([]);
    expect(b.children).toEqual(['x']);
    expect(ia.parse('<template>unclosed').children[0].children).toEqual([]);
  });

  it('reads the text a sighted reader sees', () => {
    const [el] = ia.parse('<td> core <span class="sr-only">(machine)</span><i aria-hidden="true">*</i><b hidden>no</b>\n</td>').children;
    expect(ia.visibleText(el)).toBe('core');
  });

  it('names a link by its page', () => {
    expect(ia.target('/homenet-public/host-core.html?x=1#y')).toBe('host-core.html');
    expect(ia.target('host-core.html')).toBe('host-core.html');
    expect(ia.target(undefined)).toBe('');
  });

  it('finds a badge, label or heading that names something and is not a link', () => {
    const html = [
      '<h2>Links</h2>', '<td>core</td>', '<span>nas</span>', '<th>Services</th>', '<dt>tailnet</dt>',
      '<td><a href="host-pi.html">pi</a></td>', '<a href="index.html"><span>homenet</span></a>',
      '<td><a href="network.html?node=core">core node</a></td>', '<td><span><a href="x.html">desktop</a></span></td>',
      '<td><a href="x.html">ci</a>-runner</td>', '<p>edge-ai</p>', '<h3 class="sr-only">Machines</h3>',
      '<td>no such thing</td>', '<h2>Open ports</h2>',
    ].join('');
    expect(ia.unlinkedMentions(html, 'ports.html', names)).toEqual([
      'ports.html\tLinks', 'ports.html\tServices', 'ports.html\tci-runner', 'ports.html\tcore', 'ports.html\tnas', 'ports.html\ttailnet',
    ]);
    const kind = ia.mentionKind(names);
    expect(kind('x.html\tLinks')).toBe('collection');
    expect(kind('x.html\tcore')).toBe('host');
  });

  it('does not read a bilingual half (a lang span) as a label of its own', () => {
    // components/ui/Bi.tsx renders a label as a Czech span beside an English one. The English half
    // may be an entity name ("core"); the scan must read the whole dt, not the span, so it is not
    // a false unlinked mention. A plain span naming an entity is still caught.
    const bi = '<dt><span lang="cs">Jádro</span><span lang="en">core</span></dt>';
    expect(ia.unlinkedMentions(bi, 'ports.html', names)).toEqual([]);
    expect(ia.unlinkedMentions('<dt><span>core</span></dt>', 'ports.html', names)).toEqual(['ports.html\tcore']);
  });
});

describe('the gate script', () => {
  // An export where every page of the route table names "Links" in a heading, unlinked.
  function exportWith(html) {
    const out = mkdtempSync(join(tmpdir(), 'ia-out-'));
    for (const r of routeTable(index)) {
      mkdirSync(join(out, r.file, '..'), { recursive: true });
      writeFileSync(join(out, r.file), html);
    }
    return out;
  }
  const out = exportWith('<h2>Links</h2><td><a href="host-core.html">core</a></td>');
  const pages = routeTable(index).length;

  it('refuses a missing export', () => {
    expect(() => g.findings({ root, out: mkdtempSync(join(tmpdir(), 'ia-none-')) })).toThrow(/no export in .*: run yarn build first/);
  });

  it('finds the stub pages and the mentions of an export, counted by kind', () => {
    const f = g.findings({ root, out });
    expect(f.stubs).toEqual(ia.stubPages(data, index, eco));
    expect(f.mentions).toHaveLength(pages - 1);
    expect(f.mentions).not.toContain('links.html\tLinks');
    expect(f.counts.mentions).toEqual({ collection: pages - 1 });
  });

  it('writes the baselines, then passes against them, then refuses new and stale entries', () => {
    const dir = join(mkdtempSync(join(tmpdir(), 'ia-base-')), 'baselines');
    const log = [];
    const err = [];
    const io = { log: (l) => log.push(l), err: (l) => err.push(l), baselines: dir, root };
    expect(g.main(['--out', out, '--write-baseline'], io)).toBe(0);
    expect(log.pop()).toMatch(/wrote \d+ stub pages and \d+ unlinked mentions/);
    expect(g.main(['--out', out], io)).toBe(0);
    expect(log.join('\n')).toMatch(/ia gate: \d+ stub pages .*\n.*unlinked mentions/);
    writeFileSync(join(dir, g.MENTIONS), JSON.stringify({ description: 'x', entries: ['gone.html\tLinks'] }));
    expect(g.main(['--out', out], io)).toBe(1);
    expect(err.join('\n')).toMatch(/refused: \d+ new unlinked mentions[^]*refused: 1 baseline entries no longer found, remove them from unlinked-mentions.json: gone.html\tLinks/);
  });

  it('reads a missing baseline as empty, and reports an error as exit code 2', () => {
    const { lines, code } = g.gate({ stubs: ['adr:1'], mentions: [], counts: { stubs: { adr: 1 }, mentions: {} } }, mkdtempSync(join(tmpdir(), 'ia-empty-')));
    expect(code).toBe(1);
    expect(lines[1]).toMatch(/refused: 1 new stub pages/);
    const err = [];
    expect(g.main(['--out', mkdtempSync(join(tmpdir(), 'ia-none-'))], { err: (l) => err.push(l), log: () => {} })).toBe(2);
    expect(err[0]).toMatch(/^ia gate: no export/);
  });

  it('holds the export the build wrote, when there is one', () => {
    const { code, lines } = g.gate(g.findings({ root, out: exportWith('') }));
    expect(lines[0]).toMatch(/stub pages/);
    // An export with no mention at all leaves every baselined mention stale: the baseline is
    // the export's, so only the real export passes it (yarn verify:build).
    expect(code).toBe(baseline(g.MENTIONS).length ? 1 : 0);
  });
});
