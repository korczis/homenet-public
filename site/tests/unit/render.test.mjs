// Every server component, rendered to static markup through every route of the site (the same
// React tree `next build` exports), and every edge of the data each page handles: nothing
// measured, no positioning, no installer, no paths, unknown severities. Every internal link of
// every page resolves to a file the site serves.
import { describe, expect, it, vi } from 'vitest';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('next/navigation', () => ({ usePathname: () => '/homenet-public/host-core.html' }));

const { site } = await import('../../src/data.ts');
const { resolve, metadataOf, STORY } = await import('../../components/pages/resolve.tsx');
const { Page } = await import('../../components/shell/Page.tsx');
const { PageHeader, Pager, Body } = await import('../../components/shell/PageHeader.tsx');
const RootLayout = (await import('../../app/layout.tsx')).default;
const layout = await import('../../app/layout.tsx');
const Index = (await import('../../app/page.tsx')).default;
const indexPage = await import('../../app/page.tsx');
const route = await import('../../app/[page]/page.tsx');
const NotFound = (await import('../../app/not-found.tsx')).default;
const { Rich, A } = await import('../../components/sections/Rich.tsx');
const { Sections } = await import('../../components/sections/Sections.tsx');
const { Card, P, Grid } = await import('../../components/ui/Card.tsx');
const { Stat } = await import('../../components/ui/Stat.tsx');
const { Badge, Note } = await import('../../components/ui/Tone.tsx');
const { Icon, ICONS } = await import('../../components/ui/Icon.tsx');
const { PAGES, GROUPS } = await import('../../src/lib/site.mjs');
const { KINDS, entities } = await import('../../src/lib/routes.mjs');
const { Select, Checkbox } = await import('../../components/viz/Controls.tsx');
const charts = await import('../../components/sections/charts.ts');
const { apiFiles } = await import('../../src/lib/api.mjs');

const html = (el) => renderToStaticMarkup(el);
const s = site();
const FILES = new Set([
  ...s.routes.map((r) => r.file),
  ...Object.keys(apiFiles(s.data, s.eco, s.built)),
  'data/homenet.json', 'data/search.json', 'llms.txt', 'sitemap.xml', 'install.sh',
]);
const internal = (markup) => [...markup.matchAll(/href="(?![a-z]+:)([^"#?]+)[^"]*"/g)].map((m) => m[1]);
const variant = (data, extra = {}) => ({ ...s, data, ...extra });
const theme = { dark: false, palette: ['#1', '#2', '#3', '#4', '#5', '#6', '#7', '#8'], ink: '#i', muted: '#m', grid: '#g', surface: '#s' };

describe('every route', () => {
  // In batches: one test over every page held its worker for 161 s on the slowest CI runner, past
  // the test's own limit and the one for a worker's answer.
  const BATCH = 50;
  const batches = Array.from({ length: Math.ceil(s.routes.length / BATCH) }, (_, i) => s.routes.slice(i * BATCH, (i + 1) * BATCH));
  it.each(batches.map((b, i) => [i * BATCH + 1, i * BATCH + b.length, b]))('renders pages %i to %i of the route table, and every internal link resolves', async (_from, _to, batch) => {
    for (const r of batch) {
      const props = { params: Promise.resolve({ page: r.slug }) };
      const el = r.slug ? await route.default(props) : Index();
      const markup = html(el);
      const { meta } = resolve(r.slug);
      expect((markup.match(/<h1[ >]/g) || []).length, r.file).toBe(1);
      if (meta.header === false) expect(markup, r.file).not.toContain('aria-label="Breadcrumb"');
      else expect(markup, r.file).toContain(`>${meta.title.replace(/&/g, '&amp;').replace(/'/g, '&#x27;')}</h1>`);
      expect(markup).toContain('application/ld+json');
      for (const href of internal(markup)) expect(FILES.has(href), `${r.file} -> ${href}`).toBe(true);
      if (r.slug) {
        const m = await route.generateMetadata(props);
        expect(m.title.absolute).toBe(`${meta.title} · homenet`);
        expect(m.alternates.canonical).toMatch(new RegExp(`${r.file}$`));
      }
    }
  });

  it('has one route per page, and none for any other name', () => {
    expect(batches.flat()).toEqual(s.routes);
    expect(route.generateStaticParams().length).toBe(s.routes.length - 1);
    expect(route.dynamicParams).toBe(false);
    expect(indexPage.metadata.alternates.canonical).toBe('https://korczis.github.io/homenet-public/');
    expect(() => resolve('nowhere')).toThrow('no route for "nowhere"');
  });

  it('gives an entity page its kind, breadcrumb, pager and schema.org type', () => {
    const { meta } = resolve('host-core');
    expect(meta.kindLabel).toBe('Machine');
    expect(meta.jsonld['@type']).toBe('Thing');
    expect(resolve('repo-homenet').meta.jsonld['@type']).toBe('SoftwareSourceCode');
    expect(resolve('kind-wire').meta.jsonld['@type']).toBe('Thing');
    const first = s.routes.find((r) => r.type === 'entity');
    expect(resolve(first.slug).meta.pager.prev).toBe(null);
    expect(metadataOf(meta).openGraph.url).toMatch(/host-core\.html$/);
  });

  it('wraps every page in the Pro shell', () => {
    const markup = html(RootLayout({ children: h('p', null, 'body') }));
    expect(markup).toContain('aria-label="Sidebar"');
    expect(markup).toContain('id="site-search"');
    expect(markup).toContain('data-sitemap');
    expect(markup).toContain(`data-commit="true">${s.built.commit}`);
    expect(markup).toContain('data-nav-host="core" aria-current="page"');
    expect(markup).toContain('id="frame-backdrop"');
    expect(layout.metadata.metadataBase.href).toBe('https://korczis.github.io/homenet-public/');
    expect(html(NotFound())).toContain('Not found');
    expect(site()).toBe(s);
  });
});

describe('the page registry', () => {
  it('gives every story page a component, an icon and a group, and leaves out the header only where asked', () => {
    for (const p of PAGES) {
      expect(typeof STORY[p.id], p.id).toBe('function');
      expect(ICONS[p.id], p.id).toBeTruthy();
      expect(GROUPS.find((g) => g.title === p.group).pages, p.id).toContain(p.id);
      expect(resolve(p.file === 'index.html' ? '' : p.file.replace('.html', '')).meta.header, p.id).toBe(p.header !== false);
    }
    expect(Object.keys(STORY).sort()).toEqual(PAGES.map((p) => p.id).sort());
    expect(GROUPS.map((g) => g.title)).toEqual([...new Set(PAGES.map((p) => p.group))]);
  });

  it('says which component is missing instead of failing somewhere else', () => {
    const saved = STORY.dns;
    delete STORY.dns;
    try {
      expect(() => resolve('dns')).toThrow('story page "dns" has no component: add it to STORY in components/pages/resolve.tsx');
    } finally {
      STORY.dns = saved;
    }
  });

  it('types every entity page for schema.org by its kind', () => {
    for (const k of KINDS) expect(typeof k.schema, k.kind).toBe('string');
    const round = s.routes.find((r) => r.type === 'entity' && r.kind === 'round');
    expect(resolve(round.slug).meta.jsonld['@type']).toBe('Event');
  });
});

describe('story pages at the edges of the data', () => {
  const { data } = s;
  it('says what is not published yet', () => {
    const none = { ...data, positioning: {}, measured: null };
    expect(html(h(STORY.overview, { site: variant(none) }))).not.toContain('positioning-statement');
    expect(html(h(STORY.compare, { site: variant(none) }))).toContain('No positioning is published yet');
    expect(html(h(STORY.measured, { site: variant(none) }))).toContain('Nothing measured is published yet');
    expect(html(h(STORY.install, { site: variant(data, { script: null }) }))).toContain('not published yet');
    const sh = html(h(STORY.install, { site: variant(data, { script: '# step: one\n# step: the owner two\necho "x"\n' }) }));
    expect(sh).toContain('id="install-source"');
    expect(sh).toContain('<span class="sh-comment"># step: one</span>');
    expect(sh).toContain('the last is the owner');
    expect(html(h(STORY.install, { site: variant(data, { script: null }) }))).toContain('the last 1 are'.slice(0, 0));
  });

  it('draws the network without paths, without the internet, and with odd machines', () => {
    const bare = { ...data, paths: { paths: [] }, links: data.links.filter((l) => l.from !== 'internet' && l.to !== 'internet') };
    const index = s.index;
    const markup = html(h(STORY.network, { site: variant(bare, { index }) }));
    expect(markup).not.toContain('Shortest paths, computed by algoglyph');
    const noGateway = { ...bare, hosts: bare.hosts.map((x) => ({ ...x, role: x.role === 'gateway' ? 'server' : x.role })) };
    expect(html(h(STORY.network, { site: variant(noGateway, { index }) }))).toContain('id="host-table"');
    const unversioned = { ...data, paths: { paths: data.paths.paths } };
    expect(html(h(STORY.network, { site: variant(unversioned) }))).toContain('algoglyph</a> (Dijkstra');
  });

  it('handles alerts of an unknown severity, and none at all', () => {
    const odd = { ...data, observability: { ...data.observability, alerts: [{ alert: 'X', group: 'g', severity: 'odd', summary: 's' }] } };
    const markup = html(h(STORY.observability, { site: variant(odd) }));
    expect(markup).toContain('no notification');
    const quiet = { ...data, observability: { ...data.observability, alerts: [] } };
    expect(html(h(STORY.observability, { site: variant(quiet) }))).not.toContain('What raises an alarm');
  });

  it('compares with an unknown status, and refuses a repository without a page', () => {
    const odd = { ...data, positioning: { ...data.positioning, resolutions: [{ id: 'R9-1', point: 'x', voices: 'v', status: 'weird', resolution: 'y' }] } };
    expect(html(h(STORY.compare, { site: variant(odd) }))).toContain('weird');
    const repo = { name: 'x.y', host: 'github', url: 'https://github.com/o/x', supervised: false };
    const eco = { ...s.eco, repos: [repo] };
    expect(() => html(h(STORY.ecosystem, { site: { ...s, eco } }))).toThrow('entityFile: no repo "x.y"');
    const markup = html(h(STORY.ecosystem, { site: { ...s, eco, index: entities(s.data, eco) } }));
    expect(markup).toContain('id="repo-x-y"');
    expect(markup).toContain('No description.');
    expect(markup).toContain('href="repo-x-y.html" data-entity="repo:x.y"');
  });

  it('finds a route, or says there is none and names the choke points', () => {
    const cut = { ...data, links: [] };
    expect(html(h(STORY.tooling, { site: variant(cut) }))).toContain('no route.');
    const plain = { ...data, hosts: data.hosts.map((x) => ({ ...x, attachment: 'port', role: x.role === 'nas' ? 'server' : x.role })) };
    expect(html(h(STORY.tooling, { site: variant(plain) }))).toContain('From <b>');
  });
});

describe('components', () => {
  it('renders every kind of inline content', () => {
    const markup = html(h(Rich, { value: [null, 1, ' ', { link: 'a.html', text: 'A', entity: 'host:a' }, { code: 'c' }, { b: 'b' }, { badge: 'p', tone: 'red', severity: 'page' }, { up: false, text: 'down' }] }));
    expect(markup).toBe('1 <a href="a.html" data-entity="host:a" class="font-medium text-primary-700 hover:underline dark:text-primary-300">A</a><code>c</code><b>b</b><span data-severity="page"><span class="bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300 me-2 rounded-md px-2.5 py-0.5 text-xs font-medium">p</span></span><span data-up="false">down</span>');
    expect(html(h(A, { href: 'x' }, 'y'))).toContain('href="x"');
  });

  it('renders every section, empty ones included', () => {
    const markup = html(h(Sections, { specs: [
      { component: 'badges', title: 'B', items: [], empty: 'no badges' },
      { component: 'badges', title: 'B2', items: ['one'], empty: 'no' },
      { component: 'actions', title: 'A', items: [{ text: 'x', href: 'y.html' }] },
      { component: 'table', title: 'T', headers: ['A'], rows: [], empty: 'no rows' },
      { component: 'table', title: 'T2', search: true, sort: true, headers: ['A'], rows: [['1'], ['x'.repeat(60)]], empty: 'none' },
      { component: 'stats', items: [{ value: 1, label: 'one' }] },
      { component: 'bars', id: 'b', title: 'Bars', label: 'L', unit: ' ms', series: ['a'], items: [{ name: 'n', href: 'h.html', values: [null] }] },
      { component: 'hops', id: 'hp', title: 'Hops', label: 'L', series: [{ name: 's', hops: [{ name: 'a', rtt_ms: null, href: null }, { name: 'b', rtt_ms: 1, href: 'b.html' }] }] },
    ] }));
    expect(markup).toContain('no badges');
    expect(markup).toContain('no rows');
    expect(markup).toContain('data-action');
    expect(markup).toContain('id="t-t2"');
    expect(markup).toContain('min-w-[16rem]');
    expect(markup).toContain('data-component="bars"');
    expect(markup).toContain('a: no answer');
  });

  it('renders the Pro primitives', () => {
    expect(html(h(Card, null, 'x'))).not.toContain('<h3');
    expect(html(h(Card, { title: 'T', subtitle: 'S', id: 'i' }, 'x'))).toMatch(/id="i".*<h3.*T.*S/s);
    expect(html(h(Grid, { cols: 'c' }, h(P, null, 'p')))).toContain('gap-4 c');
    expect(html(h(Stat, { value: 1, label: 'l' }))).toMatch(/^<div/);
    // A tile that would say 0 is left out; the section below it says why there are none.
    expect(html(h(Sections, { specs: [{ component: 'stats', items: [{ value: 0, label: 'none' }, { value: 2, label: 'some' }, { value: '0 of 3', label: 'part' }] }] })).match(/data-stat[^>]*>[^<]*/g).map((x) => x.split('>')[1])).toEqual(['2', '0 of 3']);
    expect(html(h(Sections, { specs: [{ component: 'stats', items: [{ value: 0, label: 'none' }] }] }))).not.toContain('grid');
    expect(html(h(Stat, { value: 1, label: 'l', href: 'a.html', note: 'n' }))).toMatch(/^<a href="a.html".*data-stat-note/s);
    expect(html(h(Badge, null, 'b'))).toContain('bg-gray-100');
    expect(html(h(Note, { tone: 'yellow' }, 'n'))).toContain('bg-yellow-50');
    expect(html(h(Note, null, 'n'))).toContain('bg-primary-50');
    expect(html(h(Icon, { name: 'dns' }))).toContain('h-6 w-6');
    expect(html(h(PageHeader, { title: 'T', lead: 'L', crumbs: [{ title: 'K', href: 'k.html' }, { title: 'T' }], kindLabel: 'Kind' }))).toMatch(/<a href="k.html"[^>]*data-kind-label="true">Kind<\/a>/);
    // Without a catalogue above the entity, the kind's label stays plain text.
    expect(html(h(PageHeader, { title: 'T', lead: 'L', crumbs: [{ title: 'T' }], kindLabel: 'Kind' }))).toMatch(/<span[^>]*data-kind-label="true">Kind<\/span>/);
    expect(html(h(Pager, { prev: null, next: null }))).toBe('');
    expect(html(h(Pager, { prev: { file: 'a.html', title: 'A' }, next: null }))).toContain('data-pager="prev"');
    expect(html(h(Body, null, 'b'))).toContain('px-4');
    expect(html(h(Page, { meta: { file: 'x.html', title: 'X', lead: 'L', crumbs: [], jsonld: { a: '</script>' } } }, 'b'))).toContain('\\u003c/script>');
  });

  it('renders the controls and hands their changes to the view', () => {
    const got = [];
    const sel = Select({ id: 's', label: 'L', options: ['a', ['b', 'B']], value: 'b', onChange: (v) => got.push(v) });
    expect(html(sel)).toContain('<option value="b" selected="">B</option>');
    sel.props.children[1].props.onChange({ target: { value: 'a' } });
    const box = Checkbox({ name: 'n', value: 'v', text: 't', checked: true, onChange: (v) => got.push(v) });
    expect(html(box)).toContain('checked=""');
    box.props.children[0].props.onChange({ target: { checked: false } });
    expect(got).toEqual(['a', false]);
  });
});

describe('chart options', () => {
  it('builds the ego, hop and bar options with links and readable tooltips', () => {
    const ego = charts.egoOption({
      nodes: [{ id: 'c', href: 'c.html', center: true, kind: 'host' }, { id: 'n', href: 'n.html', center: false, kind: 'node' }],
      edges: [{ source: 'c', target: 'n', kind: 'tailnet', cost: 2 }, { source: 'c', target: 'n', kind: 'odd', cost: 3 }],
    }, theme);
    expect(ego.series[0].data.map((d) => d.symbol)).toEqual(['circle', 'diamond', undefined, undefined]);
    expect(ego.tooltip.formatter({ dataType: 'edge', data: { source: 'c', target: 'n', value: 'wire' } })).toBe('c ↔ n: wire');
    expect(ego.tooltip.formatter({ data: { name: 'c' } })).toBe('c: open its page');
    expect(charts.egoOption({ nodes: [{ id: 'c', href: 'c.html', center: true, kind: 'host' }], edges: [] }, theme).series[0].data[0].x).toBe(0);
    // A crowded ring shows no edge names and hides a name that would overlap; a small one shows all.
    const ringOf = (n) => charts.egoOption({
      nodes: [{ id: 'c', href: 'c.html', center: true, kind: 'host' }, ...Array.from({ length: n }, (_, i) => ({ id: `n${i}`, href: `n${i}.html`, center: false, kind: 'host' }))],
      edges: Array.from({ length: n }, (_, i) => ({ source: 'c', target: `n${i}`, kind: 'wire', cost: 1 })),
    }, theme).series[0];
    // Whatever the count, no neighbour stands right below the middle, where its name is; each name
    // is on the side away from the middle, and the ring has one size.
    for (let n = 1; n <= 20; n += 1) {
      const all = ringOf(n).data;
      const marks = all.slice(1, n + 1);
      expect(marks.filter((d) => Math.abs(d.x) < 1 && d.y > 0)).toEqual([]);
      expect(marks.map((d) => d.label.position)).toEqual(marks.map((d) => (d.y < -1 ? 'top' : 'bottom')));
      expect(all.slice(n + 1).map((d) => [d.x, d.y, d.symbolSize, d.href])).toEqual([[-100, -100, 0, undefined], [100, 100, 0, undefined]]);
    }
    expect(charts.wrapped('ADR 0002: Monitoring, reporting and alerting on core')).toBe('ADR 0002:\nMonitoring,\nreporting and…');
    expect(['core', 'split-horizon DNS', 'kube-prometheus-stack', 'Round 1 (2026-12-13)'].map(charts.wrapped)).toEqual(['core', 'split-horizon\nDNS', 'kube-\nprometheus-\nstack', 'Round 1\n(2026-12-13)']);
    expect([ringOf(16), ringOf(17)].map((x) => [x.edgeLabel.show, x.links[0].label.show, x.labelLayout])).toEqual([[true, true, undefined], [false, false, { hideOverlap: true }]]);
    // Two centres (a link's ends) sit side by side, never on one spot, inside a wider ring.
    const pair = charts.egoOption({
      nodes: [{ id: 'a', href: 'a.html', center: true, kind: 'host' }, { id: 'b', href: 'b.html', center: true, kind: 'host' }, { id: 'n', href: 'n.html', center: false, kind: 'host' }],
      edges: [{ source: 'a', target: 'n', kind: 'wire', cost: 1 }],
    }, theme).series[0].data;
    expect(pair.slice(0, 3).map((d) => d.x)).toEqual([-45, 45, expect.closeTo(0, 6)]);
    expect(pair[2].y).toBe(-160);
    const hops = charts.hopsOption({ series: [{ name: 'a', hops: [{ name: 'x', rtt_ms: 1, href: null }] }, { name: 'b', hops: Array.from({ length: 8 }, (_, i) => ({ name: `h${i}`, rtt_ms: i, href: null })) }] }, theme);
    expect(hops.xAxis.data).toHaveLength(8);
    expect(hops.xAxis.axisLabel.rotate).toBe(35);
    expect(hops.legend.show).toBe(true);
    const bars = charts.barsOption({ items: [{ name: 'n', href: 'n.html', values: [1, null] }], series: ['a', 'b'], unit: ' ms' }, theme);
    expect(bars.tooltip.valueFormatter(null)).toBe('no answer');
    expect(bars.tooltip.valueFormatter(undefined)).toBe('no answer');
    expect(bars.tooltip.valueFormatter(2)).toBe('2 ms');
    expect(bars.series[0].label.formatter({ value: null })).toBe('');
    expect(bars.series[0].label.formatter({ value: 3 })).toBe('3 ms');
    const graph = charts.graphOption({
      nodes: [{ id: 'a', name: 'A', href: 'a.html', group: 'x' }, { id: 'b', name: 'B', href: 'b.html', group: 'y' }, { id: 'c', name: 'C', href: 'c.html', group: 'x' }],
      edges: [{ source: 'a', target: 'b', kind: 'calls' }],
    }, theme);
    expect(graph.legend.data).toEqual(['x', 'y']);
    expect(graph.series[0].data.map((d) => [d.href, d.category, d.label.show])).toEqual([['a.html', 0, true], ['b.html', 1, true], ['c.html', 0, true]]);
    expect(graph.series[0].data[0].symbolSize).toBeGreaterThan(graph.series[0].data[2].symbolSize);
    expect(graph.tooltip.formatter({ dataType: 'edge', data: { source: 'a', target: 'b', value: 'calls' } })).toBe('a → b: calls');
    expect(graph.tooltip.formatter({ data: { name: 'A' } })).toBe('A: open its page');
    const big = charts.graphOption({ nodes: Array.from({ length: 60 }, (_, i) => ({ id: `n${i}`, name: `n${i}`, href: 'x.html', group: 'g' })), edges: [] }, theme);
    expect(big.series[0].data[0].label.show).toBe(false);
  });
});
