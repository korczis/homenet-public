// The route layer against the data (rule project.every-entity-has-a-page): one page per entity
// of each kind, counted from the data on its own and proven able to fail (drop one entity and
// the count check names its kind); the pages at the edges of the data; the head an exported
// entity page carries; and the host page and the API saying the same thing about every machine
// (one alertsFor, one measuredOf, in model.mjs).
import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement as h } from 'react';
import * as r from '../../src/lib/routes.mjs';
import * as m from '../../src/lib/model.mjs';
import { hostDetail } from '../../src/lib/api.mjs';
import { headProblems } from '../../scripts/build.mjs';
import { readDocs } from '../../src/lib/docs-source.mjs';
import { MIN_DETAIL, pageDetail } from '../../src/lib/ia.mjs';

vi.mock('next/navigation', () => ({ usePathname: () => '/homenet-public/host-core.html' }));

const read = (f) => JSON.parse(readFileSync(new URL(`../../../public/${f}`, import.meta.url), 'utf8'));
const data = read('homenet.json');
const eco = read('ecosystem.json');
const docs = readDocs(new URL('../../..', import.meta.url).pathname);
const index = r.entities(data, eco, docs);
// Section titles and prose are bilingual (src/lib/routes.mjs): a title is a `bit` "cs / en" string
// and a label, value, empty or action text may be a `bl` { cs, en }. These helpers read the English
// side, so a test asserts meaning once, in English, without the Czech half it does not check.
const titleEn = (t) => { const s = String(t ?? ''); const i = s.indexOf(' / '); return i >= 0 ? s.slice(i + 3) : s; };
const en = (x) => (x && typeof x === 'object' && 'en' in x ? x.en : x);
const section = (specs, title) => specs.find((s) => titleEn(s.title) === title);

describe('one source for what a machine is watched by and what was measured', () => {
  it('gives the host page and the API entity the same alert rules and measurement, for every machine', () => {
    for (const h of data.hosts) {
      const specs = r.COMPOSE.host(index.get(r.key('host', h.name)), data, index, eco);
      const api = hostDetail(data, h.name);
      const onPage = section(specs, 'Alert rules that can fire here').rows.map((row) => r.plain(row[0]));
      expect(onPage, h.name).toEqual(api.alerts.map((a) => a.alert));
      expect(onPage, h.name).toEqual(m.alertsFor(data, h.name).map((a) => a.alert));
      const measured = specs.find((s) => /^Measured from /.test(titleEn(s.title)));
      expect(Boolean(measured), h.name).toBe(api.measured !== null);
      if (api.measured) {
        expect(measured.rows.find(([k]) => en(k) === 'Open TCP ports')[1], h.name).toBe(String(api.measured.services.length));
      }
    }
  });

  it('matches a machine by its whole name only, or a rule templated over every machine', () => {
    const rule = (text) => ({ text });
    expect(m.watches(rule('core is down'), 'core')).toBe(true);
    expect(m.watches(rule('score is down'), 'core')).toBe(false);
    expect(m.watches(rule('core-2 is down'), 'core')).toBe(false);
    expect(m.watches(rule('‹machine› is down'), 'anything')).toBe(true);
    expect(m.watches(rule('a.b is down'), 'a.b')).toBe(true);
    expect(m.watches(rule('axb is down'), 'a.b')).toBe(false);
    expect(m.measuredOf({ ...data, measured: null }, data.hosts[0].name)).toBe(null);
    expect(m.measuredOf(data, 'nowhere')).toBe(null);
  });
});

// How many entities of each kind the data holds, counted without the route layer.
function expected(d, e, ds = []) {
  const hosts = new Set(d.hosts.map((x) => x.name));
  const distinct = (xs) => new Set(xs).size;
  return {
    host: d.hosts.length,
    link: d.links.length,
    service: distinct([...d.hosts.flatMap((x) => x.services || []), ...((d.observability || {}).services || []).map((x) => x.name)]),
    alert: ((d.observability || {}).alerts || []).length,
    adr: (d.adrs || []).length,
    round: (d.consensus || []).length,
    tool: ((d.positioning || {}).market || []).length,
    repo: ((e && e.repos) || []).length,
    role: distinct(d.hosts.map((x) => x.role)),
    kind: distinct(d.links.map((l) => l.kind)),
    port: distinct(((d.measured || {}).hosts || []).flatMap((x) => x.services.map((sv) => sv.port))),
    node: distinct(d.links.flatMap((l) => [l.from, l.to]).filter((n) => !hosts.has(n))),
    probe: ((d.monitoring || {}).blackbox || []).length,
    watchdog: ((d.observability || {}).watchdogs || []).length,
    'dns-view': (d.dns.views || []).length,
    term: (d.glossary || []).length,
    rule: (d.rules || []).length,
    recipe: (d.recipes || []).length,
    doc: ds.length,
    // one facet page per distinct value of each grouping field, read from the data itself
    facet: [
      (d.recipes || []).map((x) => x.group), (d.rules || []).map((x) => x.source), (d.rules || []).map((x) => x.class),
      (d.rules || []).flatMap((x) => x.tags), ((d.observability || {}).alerts || []).map((x) => x.group),
      ((d.observability || {}).alerts || []).map((x) => x.severity), ((d.monitoring || {}).blackbox || []).map((x) => x.kind),
      ((d.positioning || {}).market || []).map((x) => x.category), ((e && e.repos) || []).map((x) => x.language),
      ((e && e.repos) || []).flatMap((x) => x.topics || []), ((e && e.repos) || []).map((x) => x.host),
      d.hosts.map((x) => x.os), d.hosts.map((x) => x.attachment), d.hosts.map((x) => x.arch),
    ].reduce((n, xs) => n + distinct(xs.filter(Boolean)), 0),
  };
}
// The kinds whose page count differs from the data, with both numbers; [] when every one agrees.
const mismatches = (idx, d, e, ds = []) => {
  const n = r.counts(idx);
  const want = expected(d, e, ds);
  return r.KINDS.filter((k) => n[k.kind] !== want[k.kind]).map((k) => `${k.kind}: ${n[k.kind]} pages, ${want[k.kind]} in the data`);
};
const text = (specs) => JSON.stringify(specs);

describe('one page per entity', () => {
  it('gives every entity of the data its own page, kind by kind', () => {
    expect(mismatches(index, data, eco, docs)).toEqual([]);
    const n = r.counts(index);
    for (const k of r.KINDS) expect(n[k.kind], k.kind).toBeGreaterThan(0);
    expect(n.node).toBe(2);
    expect(new Set([...index.values()].map((e) => e.file)).size).toBe(index.size);
  });

  it('fails when one entity of any kind loses its page (the negative control)', () => {
    for (const k of r.KINDS) {
      const dropped = new Map(index);
      dropped.delete([...index.keys()].find((x) => x.startsWith(`${k.kind}:`)));
      expect(mismatches(dropped, data, eco, docs), k.kind).toEqual([expect.stringMatching(new RegExp(`^${k.kind}: `))]);
    }
  });

  it('links the NAS and its NFS clients both ways, from the one list the export carries', () => {
    const servers = data.hosts.filter((x) => (x.nfs_clients || []).length);
    expect(servers.map((x) => x.name)).toEqual(['nas']);
    for (const h of data.hosts) {
      const specs = r.COMPOSE.host(index.get(r.key('host', h.name)), data, index, eco);
      const admits = section(specs, 'NFS clients the export admits');
      const mounts = section(specs, 'Mounts over NFS from');
      expect(admits ? admits.items.map((i) => r.plain(i)) : [], h.name).toEqual(h.nfs_clients || []);
      const from = servers.filter((s) => s.nfs_clients.includes(h.name)).map((s) => s.name);
      expect(mounts ? mounts.items.map((i) => r.plain(i)) : [], h.name).toEqual(from);
    }
    expect(section(r.COMPOSE.host(index.get(r.key('host', 'core')), data, index, eco), 'Mounts over NFS from').items.map((i) => r.plain(i))).toEqual(['nas']);
  });

  it('holds at the edges: nothing measured, an offline machine, a system with null fields', () => {
    const bare = { ...data, measured: null };
    const bi = r.entities(bare, eco);
    expect(mismatches(bi, bare, eco)).toEqual([]);
    expect(r.counts(bi).port).toBe(0);
    for (const h of data.hosts) expect(text(r.COMPOSE.host(bi.get(r.key('host', h.name)), bare, bi, eco))).not.toContain('Open ports (nmap');

    const name = data.measured.hosts[0].name;
    const offline = { ...data, measured: { ...data.measured, hosts: data.measured.hosts.map((x) => (x.name === name ? { ...x, up: false, services: [] } : x)) } };
    const oi = r.entities(offline, eco);
    expect(mismatches(oi, offline, eco)).toEqual([]);
    const page = text(r.COMPOSE.host(oi.get(r.key('host', name)), offline, oi, eco));
    expect(page).toContain('does not answer');
    expect(page).toContain('Not scanned: the machine did not answer.');

    const blank = { kernel: null, machine: null, os: null, cores: null, mem_gb: null, disk_gb: null, disk_used_pct: null, load1: null, uptime_days: null };
    const nulls = { ...data, measured: { ...data.measured, hosts: data.measured.hosts.map((x) => ({ ...x, system: x.name === name ? blank : x.system })) } };
    const ni = r.entities(nulls, eco);
    const sys = text(r.COMPOSE.host(ni.get(r.key('host', name)), nulls, ni, eco));
    expect(sys).toContain('withheld: it carries a private name');
    expect(sys).toContain('of ? GB disk used');
  });

  it('holds at the edges: a solo tool, a round with no resolutions, a repository with no relations', () => {
    const first = data.positioning.market[0];
    const solo = { ...data, positioning: { ...data.positioning, market: [first], date: 'no-such-round' } };
    const si = r.entities(solo, eco);
    expect(mismatches(si, solo, eco)).toEqual([]);
    expect(text(r.COMPOSE.tool(si.get(r.key('tool', first.tool)), solo, si, eco))).toContain('The only tool of its category.');
    expect(text(r.COMPOSE.round(si.get(r.key('round', '1')), solo, si, eco))).toContain('No resolutions published for this round.');

    const lone = { repos: [{ name: 'x', host: 'github', url: 'https://github.com/o/x', description: '', language: '', pages: '', supervised: false }], relations: [] };
    const li = r.entities(data, lone);
    expect(mismatches(li, data, lone)).toEqual([]);
    expect(text(r.COMPOSE.repo(li.get('repo:x'), data, li, lone))).toContain('No reviewed relation.');
  });
});

describe('probes, watchdogs, DNS views and documents', () => {
  const compose = (idx, d, kind, id) => text(r.COMPOSE[kind](idx.get(r.key(kind, id)), d, idx, eco));

  it('gives each blackbox probe its page, with the machine it reaches or where it runs', () => {
    const probes = data.monitoring.blackbox;
    expect(probes.length).toBe(Object.values(data.monitoring.probes).reduce((n, x) => n + x, 0));
    const reach = probes.find((p) => p.host);
    expect(index.get(r.key('probe', reach.name)).lead).toContain(reach.host);
    expect(compose(index, data, 'probe', reach.name)).toContain(`"entity":"host:${reach.host}"`);
    const local = probes.find((p) => p.local);
    expect(index.get(r.key('probe', local.name)).lead).toContain('the monitoring stack');
    const odd = { ...data, monitoring: { ...data.monitoring, blackbox: [{ name: 'far', kind: 'icmp', host: null, local: false, pages: false, grace: '', check: 'an echo' }] } };
    const oi = r.entities(odd, eco);
    expect(oi.get('probe:far').lead).toBe('A icmp probe that expects an echo, against a service beyond this network.');
    expect(compose(oi, odd, 'probe', 'far')).toContain('{"cs":"ne","en":"no"}');
    expect(r.counts(r.entities({ ...data, monitoring: { ...data.monitoring, blackbox: undefined } }, eco)).probe).toBe(0);
  });

  it('gives each watchdog its page, from its details or from the names alone', () => {
    const [w] = data.observability.watchdog_details;
    const page = compose(index, data, 'watchdog', w.host);
    expect(page).toContain(`"entity":"host:${data.dns.resolvers[0]}"`);
    expect(page).toContain('"entity":"watchdog:');
    const names = { ...data, observability: { ...data.observability, watchdog_details: undefined, watchdogs: [w.host] } };
    const ni = r.entities(names, eco);
    expect(ni.get(r.key('watchdog', w.host)).watchdog.runtime).toBe('');
    expect(compose(ni, names, 'watchdog', w.host)).toContain('The only watchdog.');
    expect(r.counts(r.entities({ ...data, observability: undefined }, eco)).watchdog).toBe(0);
  });

  it('gives each DNS view its page: who asks in it and what each name is answered with', () => {
    for (const v of data.dns.views) {
      const e = index.get(r.key('dns-view', v));
      expect(e.view.clients.length, v).toBeGreaterThan(0);
      expect(e.lead).not.toContain(`The ${v} view of`);
      const rows = section(r.COMPOSE['dns-view'](e, data, index, eco), `What each name is answered with, asked by ${e.view.clients[0]}`).rows;
      expect(rows.length).toBe(data.hosts.length);
    }
    const odd = { ...data, dns: { ...data.dns, views: ['guest'] } };
    const oi = r.entities(odd, eco);
    expect(oi.get('dns-view:guest').lead).toBe(`The guest view of ${data.dns.zone}.`);
    expect(compose(oi, odd, 'dns-view', 'guest')).toContain('No machine asks in this view.');
    expect(r.counts(r.entities({ ...data, dns: { ...data.dns, views: undefined } }, eco))['dns-view']).toBe(0);
  });

  it('makes every document an entity of the route table, named by its prefix', () => {
    const docEntities = [...index.values()].filter((e) => e.kind === 'doc');
    expect(docEntities.map((e) => e.file)).toEqual(docs.map((d) => d.file));
    expect(r.file('doc', 'a-b')).toBe('docs-a-b.html');
    const [d] = docs;
    const bare = r.entities(data, eco, r.docIndex([{ ...d, description: '' }]));
    const e = bare.get(r.key('doc', d.slug));
    expect(e.lead).toBe(`${d.path} in the public repository.`);
    expect(e.text).toBe(`${d.path} `);
    expect(r.docSection('site/x.md')).toBe('The site and its code');
    expect(r.docSection('docs/x.md')).toBe('The public repository');
    expect(r.docIndex([d])).toEqual([{ slug: d.slug, path: d.path, title: d.title, description: d.description, audience: d.audience }]);
  });
});

describe('the resolutions of a round', () => {
  const rounds = [...index.values()].filter((e) => e.kind === 'round');
  const rows = (d, idx, id) => section(r.COMPOSE.round(idx.get(r.key('round', id)), d, idx, eco), 'What was agreed and done').rows.length;

  it('shows them on the round the positioning came from (its folder), and on no other', () => {
    expect(rounds.length).toBeGreaterThan(1);
    expect(rounds.filter((e) => e.round.date === data.positioning.date)).toHaveLength(1);
    for (const e of rounds) expect(rows(data, index, e.id) > 0, e.id).toBe(e.round.date === data.positioning.date);
  });

  it('shows them on the newest round when they came from it, and not on an older one', () => {
    const [older, newest] = [rounds[0], rounds.at(-1)];
    const d = { ...data, positioning: { ...data.positioning, date: newest.round.date } };
    const idx = r.entities(d, eco);
    expect(rows(d, idx, newest.id)).toBe(data.positioning.resolutions.length);
    expect(rows(d, idx, older.id)).toBe(0);
    const none = { ...data, positioning: { ...data.positioning, date: undefined } };
    expect(rounds.map((e) => rows(none, r.entities(none, eco), e.id))).toEqual(rounds.map(() => 0));
  });
});

describe('the head of an exported entity page', () => {
  it('carries the canonical address, OpenGraph title and url, and JSON-LD of the same address', async () => {
    const { resolve, metadataOf } = await import('../../components/pages/resolve.tsx');
    const { Page } = await import('../../components/shell/Page.tsx');
    const file = index.get(r.key('host', data.hosts[0].name)).file;
    const { meta, body } = resolve(file.replace(/\.html$/, ''));
    const md = metadataOf(meta);
    // The head as next build writes it from this metadata, and the body from the same Page.
    const html = `<link rel="canonical" href="${md.alternates.canonical}"/>`
      + `<meta property="og:title" content="${md.openGraph.title}"/><meta property="og:url" content="${md.openGraph.url}"/>`
      + renderToStaticMarkup(h(Page, { meta }, body));
    expect(headProblems(html, file)).toEqual([]);
    expect(md.openGraph.title).toBe(`${data.hosts[0].name} · homenet`);
    const ld = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)[1]);
    expect(ld).toMatchObject({ '@type': r.KIND.host.schema, name: data.hosts[0].name, url: md.alternates.canonical });
    expect(headProblems(html.replace(/<link rel="canonical"[^>]*>/, ''), file)).toEqual([`${file}: canonical`]);
  });
});

describe('glossary terms, rules and recipes: their own pages and every relation derived', () => {
  const compose = (kind, id) => r.COMPOSE[kind](index.get(r.key(kind, id)), data, index, eco);

  it('resolves every glossary reference, and names the one that does not', () => {
    expect(r.unresolvedSee(data, index)).toEqual([]);
    const typo = { ...data, glossary: [{ id: 'x', term: 'x', aliases: [], definition: 'd', see: ['host:nowhere'] }] };
    expect(r.unresolvedSee(typo, r.entities(typo, eco))).toEqual(['x → host:nowhere']);
    expect(r.unresolvedSee({ ...data, glossary: undefined }, index)).toEqual([]);
  });

  it('derives where a term is mentioned, by whole word and alias, never on its own page', () => {
    const t = { term: 'tailnet', aliases: ['Tailscale'] };
    expect(r.termPattern(t).test('over the Tailnet today')).toBe(true);
    expect(r.termPattern(t).test('tailscale up')).toBe(true);
    expect(r.termPattern(t).test('tailnet-only')).toBe(false);
    const tailnet = data.glossary.find((x) => x.id === 'tailnet');
    const where = r.mentionsOf(index, tailnet);
    expect(where.length).toBeGreaterThan(3);
    expect(where.some((e) => e.kind === 'term' && e.id === 'tailnet')).toBe(false);
    const specs = compose('term', 'tailnet');
    expect(section(specs, 'Mentioned in').rows).toHaveLength(where.length);
    expect(section(specs, 'Explained by').items.map(r.plain)).toContain('tailnet');
    expect(section(specs, 'Definition').rows[3][1]).toBe(`${where.length} pages`);
    expect(r.termsIn(data, index.get(r.key('term', 'tailnet'))).map((x) => x.id)).not.toContain('tailnet');
    expect(r.termsIn({ ...data, glossary: undefined }, index.get(r.key('host', data.hosts[0].name)))).toEqual([]);
  });

  it('composes a term with nothing around it', () => {
    const lone = { ...data, glossary: [{ id: 'zz', term: 'zzqx', aliases: [], definition: 'd', see: [] }] };
    const li = r.entities(lone, eco);
    const specs = r.COMPOSE.term(li.get('term:zz'), lone, li, eco);
    expect(text(specs)).toContain('No page explains it further.');
    expect(text(specs)).toContain('No page mentions it yet.');
    expect(section(specs, 'Definition').rows[1][1]).toBe('—');
    expect(section(specs, 'How it connects').nodes).toHaveLength(1);
  });

  it('gives a rule its class, source, what it builds on and what builds on it', () => {
    const leaf = data.rules.find((x) => x.depends_on.length);
    const specs = compose('rule', leaf.id);
    const rows = section(specs, 'What it builds on, and what builds on it').rows;
    expect(rows.filter((row) => row[1] === 'builds on').map((row) => row[0].entity)).toEqual(leaf.depends_on.map((d) => `rule:${d}`));
    const base = data.rules.find((x) => data.rules.some((y) => y.depends_on.includes(x.id)));
    expect(section(compose('rule', base.id), 'What it builds on, and what builds on it').rows.some((row) => row[1] === 'needed by')).toBe(true);
    const from = (src) => section(compose('rule', data.rules.find((x) => x.source === src).id), 'The rule').rows[2][1];
    expect([from('project'), from('fleet'), from('majordomus')].map(r.plain)).toEqual(['this repository', "the owner's fleet pack", "Majordomus's own rules"]);
    // Class, From and Status are rule data set aside ({ aside }) so the page is judged on its
    // bilingual chrome; the facet link and its tone live under .aside.
    expect(from('fleet').aside.entity).toBe('facet:rule-source/fleet');
    const named = section(compose('rule', 'project.measured-not-remembered'), 'Recipes it names');
    expect(named.items.map(r.plain)).toContain('just verify');
    // The recipe links are data, set aside so the page is judged on its bilingual chrome.
    expect(named.items.every((x) => 'aside' in x)).toBe(true);
    const bare = { ...data, rules: [{ id: 'x.y', title: '', description: '', statement: '', class: 'advisory', status: 'active', source: 'project', tags: [], depends_on: [] }] };
    const bi = r.entities(bare, eco);
    const bs = r.COMPOSE.rule(bi.get('rule:x.y'), bare, bi, eco);
    expect(bi.get('rule:x.y').title).toBe('x.y');
    expect(section(bs, 'The rule').rows[1][1].aside.tone).toBe('gray');
    expect(text(bs)).toContain('It stands alone');
    expect(text(bs)).toContain('It names no recipe.');
  });

  it('gives a recipe how to run it, what it needs, what it calls and who calls it', () => {
    const specs = compose('recipe', 'public-publish');
    expect(section(specs, 'The recipe').rows[0][1]).toEqual({ code: 'just public-publish' });
    expect(section(specs, 'How it connects').rows.map((row) => [row[0].entity, row[1]])).toContainEqual(['recipe:public-export', 'its body calls it']);
    const ex = section(compose('recipe', 'public-export'), 'How it connects').rows.map((row) => [row[0].entity, row[1]]);
    expect(ex).toContainEqual(['recipe:public-publish', 'calls this one']);
    const dep = data.recipes.find((x) => x.deps.length);
    expect(section(compose('recipe', dep.deps[0]), 'How it connects').rows.some((row) => row[1] === 'needs this one first')).toBe(true);
    expect(section(compose('recipe', dep.name), 'The recipe').rows[4][1]).not.toBe('nothing');
    expect(section(compose('recipe', 'verify'), 'Rules that name it').items.length).toBeGreaterThan(0);
    const arm = section(compose('recipe', 'host-revert-arm'), 'The recipe').rows[0][1];
    expect(arm).toEqual({ code: 'just host-revert-arm <host> <minutes>' });
    const lone = { ...data, recipes: [{ name: 'solo', group: 'g', doc: '', params: [], deps: [], calls: [] }] };
    const li = r.entities(lone, eco);
    const ls = r.COMPOSE.recipe(li.get('recipe:solo'), lone, li, eco);
    expect(li.get('recipe:solo').lead).toBe('The solo recipe.');
    expect(text(ls)).toContain('It stands alone');
    expect(text(ls)).toContain('The only recipe of its group.');
    expect(en(section(ls, 'The recipe').rows[3][1])).toBe('none');
  });

  it('finds recipes named in prose, only the ones that exist', () => {
    expect(r.recipesIn(data, 'run `just verify` then just gen-check, never just nonsense')).toEqual(['verify', 'gen-check']);
    expect(r.recipesIn({ ...data, recipes: undefined }, 'just verify')).toEqual([]);
  });

  it('draws each relation kind as one graph whose every edge joins two of its nodes', () => {
    for (const kind of r.RELATION_KINDS) {
      const g = r.relationGraph(data, index, kind);
      const ids = new Set(g.nodes.map((n) => n.id));
      expect(g.nodes.length, kind).toBe(r.counts(index)[kind]);
      expect(g.edges.length, kind).toBeGreaterThan(0);
      for (const e of g.edges) expect(ids.has(e.source) && ids.has(e.target), `${kind} ${e.source}→${e.target}`).toBe(true);
      for (const n of g.nodes) expect(index.get(r.key(kind, n.id)).file).toBe(n.href);
    }
    expect(r.relationGraph(data, index, 'rule').nodes[0].name).toMatch(/\./);
    expect(r.relationGraph(data, index, 'recipe').nodes.map((n) => n.name)).toContain('gen');
  });
});

describe('a service page: what runs it, what probes it, what can page for it, all derived', () => {
  const svc = (id) => index.get(r.key('service', id));
  const ids = (xs) => xs.map((x) => x.id);

  it('relates a stack service to the stack machine, its probe and the pipeline rules', () => {
    const g = r.serviceRelations(data, index, svc('grafana').service);
    expect(ids(g.hosts)).toEqual([data.dns.resolvers[0]]);
    expect(ids(g.probes)).toContain('grafana');
    expect(ids(g.rules)).toEqual(expect.arrayContaining(['ProbeFailed', 'Watchdog']));
    expect(ids(g.rules)).not.toContain('ServiceDown');
  });

  it('relates a machine service to its machines and the per-service probe rules only', () => {
    const name = data.hosts.flatMap((h) => h.services).find((n) => !(data.monitoring.blackbox || []).some((p) => p.name.includes(n.split('-')[0])));
    const g = r.serviceRelations(data, index, svc(name).service);
    expect(ids(g.hosts)).toEqual(svc(name).service.hosts);
    expect(g.probes).toEqual([]);
    expect(ids(g.rules)).toEqual(['ServiceAway', 'ServiceDown']);
  });

  it('composes stats, a relation graph, round-trip bars and the tables', () => {
    const specs = r.COMPOSE.service(svc('majordomus-hub'), data, index, eco);
    const stats = specs.find((s) => s.component === 'stats').items;
    expect(stats[0].value).toBe(svc('majordomus-hub').service.hosts.length);
    expect(stats[0].label).toBe('machines run it');
    const graph = section(specs, 'How it connects');
    expect(graph.nodes[0]).toMatchObject({ center: true, href: svc('majordomus-hub').file });
    expect(graph.edges.some((x) => x.kind === 'probed by')).toBe(true);
    const bars = specs.find((s) => s.component === 'bars');
    expect(bars.items.every((it) => index.get(r.key('host', it.name)).file === it.href)).toBe(true);
    expect(section(specs, 'Blackbox probes that reach it').rows.length).toBeGreaterThan(0);
    const single = r.COMPOSE.service(svc('grafana'), data, index, eco);
    expect(single.find((s) => s.component === 'stats').items[0].label).toBe('machine runs it');
    expect(en(section(single, 'Facts').rows[3][1])).toBe('the monitoring stack');
  });

  it('holds without a measurement, probes, rules or glossary', () => {
    const bare = { ...data, measured: null, monitoring: { ...data.monitoring, blackbox: undefined }, observability: { ...data.observability, alerts: [] }, glossary: undefined };
    const bi = r.entities(bare, eco);
    const specs = r.COMPOSE.service(bi.get(r.key('service', 'majordomus-hub')), bare, bi, eco);
    expect(specs.some((s) => s.component === 'bars')).toBe(false);
    expect(text(specs)).toContain('No blackbox probe names it.');
    expect(text(specs)).toContain('No rule watches it.');
    expect(text(specs)).toContain('No glossary term names it.');
    const offline = { ...data, measured: { ...data.measured, hosts: data.measured.hosts.map((m) => ({ ...m, lan: m.lan && { ...m.lan, loss: 1 }, tailnet: null })) } };
    const oi = r.entities(offline, eco);
    const ob = r.COMPOSE.service(oi.get(r.key('service', 'majordomus-hub')), offline, oi, eco).find((s) => s.component === 'bars');
    expect(ob.items.every((it) => it.values.every((v) => v === null))).toBe(true);
  });
});

describe('glossary terms on entity pages', () => {
  const glossary = [
    { id: 'inventory', term: 'inventory', aliases: ['hosts.yaml'], definition: 'The one file.' },
    { id: 'derived', term: 'derived', aliases: [], definition: 'Built by a script.' },
    { id: 'derived-file', term: 'derived file', aliases: [], definition: 'A derived output.' },
  ];
  const term = (id, word, definition) => ({ link: `term-${id}.html`, text: word, entity: `term:${id}`, term: true, title: definition });

  it('finds the earliest term, the longer of two at one place, and none once all are done', () => {
    expect(r.firstTerm('a derived file and the inventory', glossary, new Set())).toMatchObject({ term: { id: 'derived-file' }, index: 2, word: 'derived file' });
    expect(r.firstTerm('a derived file', glossary, new Set(['derived-file']))).toMatchObject({ term: { id: 'derived' }, word: 'derived' });
    expect(r.firstTerm('nothing here', glossary, new Set())).toBeNull();
  });

  it('links each term once in a block of text, keeps the text around it, and never a term on its own page', () => {
    expect(r.withTerms('The inventory is derived from hosts.yaml and the inventory.', glossary)).toEqual([
      'The ', term('inventory', 'inventory', 'The one file.'), ' is ', term('derived', 'derived', 'Built by a script.'), ' from hosts.yaml and the inventory.',
    ]);
    expect(r.withTerms('inventory', glossary)).toEqual([term('inventory', 'inventory', 'The one file.')]);
    expect(r.withTerms('The inventory, derived.', glossary, 'inventory')).toEqual(['The inventory, ', term('derived', 'derived', 'Built by a script.'), '.']);
    expect(r.withTerms('Nothing to link.', glossary)).toBe('Nothing to link.');
  });

  it('links plain-text facts only, and leaves every other section and value as it is', () => {
    const specs = [
      { component: 'facts', title: 'Facts', rows: [['Text', 'from the inventory'], ['Link', { link: 'x.html', text: 'inventory' }], ['Number', 3], ['Body', { aside: 'from the inventory' }]] },
      { component: 'badges', title: 'Badges', items: ['inventory'], empty: '' },
    ];
    expect(r.linkFacts(specs, glossary)).toEqual([
      // A set-aside body keeps its glossary links; a non-string value and every other section pass through.
      { component: 'facts', title: 'Facts', rows: [['Text', ['from the ', term('inventory', 'inventory', 'The one file.')]], ['Link', { link: 'x.html', text: 'inventory' }], ['Number', 3], ['Body', { aside: ['from the ', term('inventory', 'inventory', 'The one file.')] }]] },
      specs[1],
    ]);
  });

  it('links a title and a fact label that name a collection to its catalogue, and nothing else', async () => {
    const specs = [
      { component: 'table', title: 'Links', headers: [], rows: [], empty: 'No links.' },
      { component: 'badges', title: 'Services', items: ['x'], empty: '' },
      { component: 'facts', title: 'Facts', rows: [['Watchdog', 'no'], ['DNS name', 'x']] },
      { component: 'table', title: 'Roles', headers: ['A'], rows: [['a']], empty: '' },
    ];
    const linked = r.linkHeadings(specs);
    expect(linked.map((s) => s.titleHref)).toEqual(['links.html', 'services.html', undefined, 'roles.html']);
    expect(linked[2].rows).toEqual([['Watchdog', 'no', 'watchdogs.html'], ['DNS name', 'x']]);
    const { Sections } = await import('../../components/sections/Sections.tsx');
    const html = renderToStaticMarkup(h(Sections, { specs: linked }));
    for (const [file, text] of [['links.html', 'Links'], ['services.html', 'Services'], ['watchdogs.html', 'Watchdog'], ['roles.html', 'Roles']]) {
      expect(html).toMatch(new RegExp(`<a href="${file}"[^>]*>${text}</a>`));
    }
    expect(html).toContain('>DNS name</dt>');
  });

  it('renders a term link with its definition and a dotted underline, in a fact and in the lead', async () => {
    const { Rich } = await import('../../components/sections/Rich.tsx');
    const { PageHeader } = await import('../../components/shell/PageHeader.tsx');
    const link = renderToStaticMarkup(h(Rich, { value: r.withTerms('the inventory', glossary) }));
    expect(link).toContain('href="term-inventory.html"');
    expect(link).toContain('data-entity="term:inventory"');
    expect(link).toContain('title="The one file."');
    expect(link).toContain('term-link underline decoration-dotted');
    expect(renderToStaticMarkup(h(Rich, { value: { link: 'x.html', text: 'x' } }))).not.toContain('term-link');
    const head = (p) => renderToStaticMarkup(h(PageHeader, { title: 'T', lead: 'the inventory', crumbs: [], ...p }));
    expect(head({})).toContain('<p class="mt-2 text-base text-gray-500 dark:text-gray-400" data-lead="true">the inventory</p>');
    expect(head({ leadTerms: r.withTerms('the inventory', glossary) })).toContain('term-inventory.html');
  });

  it('links the real glossary on a real entity page: the term page never links to itself', () => {
    const t = (data.glossary || [])[0];
    const e = index.get(r.key('term', t.id));
    const linked = r.linkFacts(r.COMPOSE.term(e, data, index), data.glossary, t.id);
    const facts = JSON.stringify(linked.filter((s) => s.component === 'facts'));
    expect(facts).not.toContain(`term-${t.id}.html`);
  });
});

describe('detailed pages for links, link kinds, roles and open ports, all derived', () => {
  const nonEmpty = (specs) => specs.filter((s) => {
    const items = s.rows || s.items || s.series || s.nodes;
    return !Array.isArray(items) || items.length > 0;
  });
  const links = (specs) => JSON.stringify(specs);

  it('gives every page of the four kinds at least five derived sections', () => {
    for (const e of index.values()) {
      if (!['link', 'kind', 'role', 'port'].includes(e.kind)) continue;
      expect(nonEmpty(r.COMPOSE[e.kind](e, data, index, eco)).length, e.file).toBeGreaterThanOrEqual(5);
    }
  });

  it('a link page links both ends and their roles, draws both neighbourhoods and says what is lost without it', () => {
    const l = data.links.find((x) => x.from === 'switch-ap' && x.to === 'core');
    const specs = r.COMPOSE.link(index.get(r.key('link', m.linkId(l))), data, index, eco);
    const ego = specs.find((s) => s.component === 'ego');
    expect(titleEn(ego.title)).toBe('Around its two ends');
    expect(ego.nodes.filter((n) => n.center).map((n) => n.id).sort()).toEqual(['core', 'switch-ap']);
    expect(new Set(ego.edges.map((x) => [x.source, x.target].sort().join('--'))).size).toBe(ego.edges.length);
    const facts = section(specs, 'Facts').rows;
    expect(r.plain(facts.find(([k]) => en(k) === 'Roles of its ends')[1])).toBe('switch-ap ↔ server');
    const lost = section(specs, 'Without this link').rows.map((row) => row.map(r.plain));
    // core has a second cable to the core switch, so losing this one costs it one step, not three
    expect(lost.find((row) => row[0] === 'core')).toEqual(['core', 'cost 3 → cost 4', 'unchanged']);
    expect(links(specs)).toContain('"entity":"role:server"');
    const bars = specs.find((s) => s.component === 'bars');
    expect(bars.title).toMatch(new RegExp(`measured from ${data.measured.vantage} on ${data.measured.measured_at}$`));
  });

  it('a link to a virtual node names the node, and a link no path crosses changes nothing', () => {
    const l = data.links.find((x) => x.from === 'internet');
    const specs = r.COMPOSE.link(index.get(r.key('link', m.linkId(l))), data, index, eco);
    expect(r.plain(section(specs, 'Facts').rows.find(([k]) => en(k) === 'Roles of its ends')[1])).toMatch(/^virtual node ↔ /);
    const side = { ...data, links: [...data.links, { from: 'nas', to: 'desktop', kind: 'wire', cost: 50 }] };
    const si = r.entities(side, eco, docs);
    const quiet = r.COMPOSE.link(si.get(r.key('link', 'nas--desktop')), side, si, eco);
    expect(section(quiet, 'Without this link').rows).toEqual([]);
    expect(section(quiet, 'Shortest paths over this link').rows).toEqual([]);
  });

  it('links a stat whose label is a glossary term to the term', () => {
    const t = data.glossary.find((g) => g.term === 'routing cost');
    expect(r.termHref(data, index, 'Routing Cost')).toBe(index.get(r.key('term', t.id)).file);
    expect(r.termHref(data, index, 'no such word')).toBe(undefined);
    expect(r.termHref({ ...data, glossary: undefined }, index, 'routing cost')).toBe(undefined);
    const l = data.links[0];
    expect(r.COMPOSE.link(index.get(r.key('link', m.linkId(l))), data, index, eco)[0].items[0].href).toBe(index.get(r.key('term', t.id)).file);
  });

  it('reads a lost way, another path at the same cost and an unchanged one', () => {
    const p = (path, cost) => ({ path, cost });
    expect(r.change(p(['a', 'b'], 2), p(['a', 'b'], 2))).toBe('unchanged');
    expect(r.change(p(['a', 'b'], 2), p(['a', 'c', 'b'], 2))).toBe('another path, cost 2');
    expect(r.change(p(['a', 'b'], 2), null)).toBe('cost 2 → lost');
    expect(r.change(null, null)).toBe('unchanged');
    const cutOff = r.lossWithout(data, data.links.filter((l) => l.from === 'internet').map(m.linkId));
    expect(cutOff.length).toBe(data.hosts.length);
    expect(cutOff.every((x) => x.after.out === null)).toBe(true);
    const inland = { ...data, links: data.links.filter((l) => l.from !== 'internet' && l.to !== 'internet') };
    expect(r.lossWithout(inland, []).length).toBe(0);
    expect(r.lossWithout(inland, inland.links.map(m.linkId)).every((x) => x.before.out === null)).toBe(true);
  });

  it('a link kind lists its links with the paths over each, draws what it joins and compares every kind', () => {
    const kind = data.links[0].kind;
    const specs = r.COMPOSE.kind(index.get(r.key('kind', kind)), data, index, eco);
    expect(section(specs, `Every ${kind} link`).rows.length).toBe(data.links.filter((l) => l.kind === kind).length);
    const graph = specs.find((s) => s.component === 'graph');
    expect(graph.id).toBe('joins');
    expect(graph.nodes.every((n) => n.href.endsWith('.html'))).toBe(true);
    const compared = section(specs, 'Every link kind, compared').rows;
    expect(compared.length).toBe(m.linkKinds(data).length);
    expect(compared.find((row) => r.plain(row[0]) === kind)[0]).toEqual({ b: kind });
  });

  it('a role lists its machines, their services, their links by kind and the rules that can fire for them', () => {
    const specs = r.COMPOSE.role(index.get(r.key('role', 'server')), data, index, eco);
    const servers = data.hosts.filter((h) => h.role === 'server');
    expect(section(specs, 'Machines in this role').rows.length).toBe(servers.length);
    expect(section(specs, 'Services they run').items.map(r.plain)).toEqual([...new Set(servers.flatMap((h) => h.services || []))].sort());
    const rules = section(specs, 'Alert rules that can fire for them').rows;
    for (const row of rules) expect(r.plain(row[2]).length).toBeGreaterThan(0);
    expect(specs.find((s) => s.component === 'graph').id).toBe('role-links');
    const bare = r.COMPOSE.role(index.get(r.key('role', 'switch')), data, index, eco);
    expect(section(bare, 'Services they run').items).toEqual([]);
  });

  it('an open port names who answers, what measured it, and the probes and rules that touch it', () => {
    const ssh = r.COMPOSE.port(index.get(r.key('port', '22')), data, index, eco);
    const facts = ssh.find((s) => /^Measured from /.test(titleEn(s.title)));
    expect(titleEn(facts.title)).toBe(`Measured from ${data.measured.vantage} on ${data.measured.measured_at}`);
    expect(r.plain(en(facts.rows.find(([k]) => en(k) === 'Source')[1]))).toMatch(/nmap/);
    expect(section(ssh, 'Blackbox probes and alert rules that touch it').rows.map((row) => r.plain(row[0]))).toEqual(['core-ssh-lan', 'core-ssh-tailnet']);
    const machines = section(ssh, 'Machines that answer on it').rows;
    expect(machines.every((row) => row[0].entity && row[1].entity && row[1].entity.startsWith('role:'))).toBe(true);
    const rare = r.COMPOSE.port(index.get(r.key('port', '9001')), data, index, eco);
    expect(section(rare, 'Blackbox probes and alert rules that touch it').rows).toEqual([]);
  });

  it('draws no measured bars where nothing was measured', () => {
    const bare = { ...data, measured: { ...data.measured, hosts: data.measured.hosts.slice(0, 1) } };
    const bi = r.entities(bare, eco, docs);
    const quiet = data.links.find((l) => ![l.from, l.to].includes(bare.measured.hosts[0].name) && data.hosts.some((h) => h.name === l.from));
    expect(r.COMPOSE.link(bi.get(r.key('link', m.linkId(quiet))), bare, bi, eco).some((s) => s.component === 'bars')).toBe(false);
  });
});

describe('facets: every value that groups entities has its own page, linked wherever it shows', () => {
  const facets = [...index.values()].filter((e) => e.kind === 'facet');

  it('derives one page per value of every declared field, each with its members', () => {
    for (const f of r.FACETS) {
      const of = [...index.values()].filter((e) => e.kind === f.of);
      const values = new Set(of.flatMap((e) => f.values(e).filter(Boolean)));
      const mine = facets.filter((e) => e.facet.family === f.id);
      expect(mine.map((e) => e.facet.value).sort(), f.id).toEqual([...values].sort());
      for (const e of mine) {
        expect(e.facet.members.length, e.id).toBeGreaterThan(0);
        expect(e.facet.members.every((k) => f.values(index.get(k)).includes(e.facet.value)), e.id).toBe(true);
      }
    }
    expect(r.slug('C++')).toBe('c-plus-plus');
    expect(r.slug('C#')).toBe('c-sharp');
    expect(r.many('repository')).toBe('repositories');
    expect(r.many('day')).toBe('days');
  });

  it('refuses two values that would share one page', () => {
    const clash = { ...data, recipes: [...data.recipes, { ...data.recipes[0], name: 'zz-one', group: 'a b' }, { ...data.recipes[0], name: 'zz-two', group: 'a-b' }] };
    expect(() => r.entities(clash, eco)).toThrow(/would share the page facet-recipe-group-a-b\.html/);
  });

  it('gives a facet a detailed page from one template: stats, facts, graph, members, shared values, siblings, terms', () => {
    const page = (id) => r.COMPOSE.facet(index.get(r.key('facet', id)), data, index, eco);
    const group = data.recipes[0].group;
    const specs = page(`recipe-group/${group}`);
    expect(specs.map((s) => s.component)).toEqual(['stats', 'facts', expect.stringMatching(/^(ego|graph)$/), 'table', 'badges', 'badges', 'actions']);
    const members = section(specs, `The recipes with this recipe group`);
    expect(members.id).toBe('members');
    expect(members.rows.map((row) => r.plain(row[0]))).toEqual(data.recipes.filter((x) => x.group === group).map((x) => `just ${x.name}`));
    const every = section(specs, 'Every recipe group').items;
    // every sibling-value badge is set aside (data-lang-aside): the current value plain, the rest linked
    expect(every.every((x) => 'aside' in x)).toBe(true);
    expect(every.filter((x) => x.aside.b)).toHaveLength(1);
    expect(every.filter((x) => x.aside.link).every((x) => x.aside.entity.startsWith('facet:recipe-group/'))).toBe(true);
    // rules carry other facets (class, tags): what else they share is linked, and set aside as data
    const source = page('rule-source/project');
    const shared = section(source, 'What else they share');
    expect(shared.rows.map(([k]) => en(k))).toEqual(['Rule class', 'Rule tag']);
    expect(shared.rows.every(([, v]) => 'aside' in v)).toBe(true);
    expect(JSON.stringify(shared.rows)).toContain('"entity":"facet:rule-class/');
    // members that relate draw their relation subgraph; members that do not, an ego graph
    const withEdges = facets.filter((e) => r.RELATION_KINDS.includes(e.facet.of)).map((e) => r.COMPOSE.facet(e, data, index, eco)[2]).find((s) => s.component === 'graph');
    expect(withEdges.edges.length).toBeGreaterThan(0);
    const keep = new Set(withEdges.nodes.map((n) => n.id));
    expect(withEdges.edges.every((x) => keep.has(x.source) && keep.has(x.target))).toBe(true);
    const host = page(`os/${data.hosts[0].os}`);
    expect(host[2].component).toBe('ego');
    expect(section(host, 'Glossary terms they use')).toBeTruthy();
    const solo = facets.find((e) => e.facet.members.length === 1);
    expect(r.COMPOSE.facet(solo, data, index, eco)[0].items[0].label).toBe(`${r.KIND[solo.facet.of].label.toLowerCase()} with this value`);
  });

  it('links a facet value from catalogues, facts and badges, and links the glossary in prose columns', () => {
    const recipes = r.catalogue(index, 'recipe', undefined, data.glossary);
    const col = recipes.headers.indexOf('Group');
    expect(recipes.rows.every((row) => row[col].entity === `facet:recipe-group/${row[col].text}`)).toBe(true);
    expect(recipes.rows.some((row) => Array.isArray(row[recipes.headers.indexOf('What it does')]))).toBe(true);
    const terms = r.catalogue(index, 'term', undefined, data.glossary);
    for (const row of terms.rows) {
      const cell = row[terms.headers.indexOf('What it means')];
      if (Array.isArray(cell)) expect(cell.filter((x) => x.term).map((x) => x.entity)).not.toContain(row[0].entity);
    }
    expect(r.catalogue(index, 'recipe').rows.every((row) => typeof row[recipes.headers.indexOf('What it does')] === 'string')).toBe(true);
    const alerts = r.catalogue(index, 'alert');
    expect(alerts.rows.every((row) => row[alerts.headers.indexOf('Severity')].entity.startsWith('facet:severity/'))).toBe(true);
    const rules = r.catalogue(index, 'rule');
    expect(rules.rows.every((row) => row[rules.headers.indexOf('Class')].entity.startsWith('facet:rule-class/'))).toBe(true);
    expect(r.facetLink(index, 'language', '')).toBe('—');
    expect(r.facetLink(index, 'language', 'no such language')).toBe('no such language');
    const host = r.COMPOSE.host(index.get(r.key('host', data.hosts[0].name)), data, index, eco);
    expect(section(host, 'Facts').rows.find(([k]) => en(k) === 'Operating system')[1].entity).toBe(`facet:os/${data.hosts[0].os}`);
    const facetsTable = r.catalogue(index, 'facet');
    expect(facetsTable.rows).toHaveLength(facets.length);
  });
});

describe('facets on the pages of the other kinds', () => {
  it('a role links its machines\' operating system, attachment and its rules\' severity to their facets', () => {
    const specs = r.COMPOSE.role(index.get(r.key('role', 'server')), data, index, eco);
    const machines = section(specs, 'Machines in this role').rows;
    expect(machines.every((row) => row[1].entity.startsWith('facet:os/') && row[2].entity.startsWith('facet:attachment/'))).toBe(true);
    const rules = section(specs, 'Alert rules that can fire for them').rows;
    expect(rules.every((row) => row[1].entity.startsWith('facet:severity/'))).toBe(true);
  });
});

describe('detailed pages for decisions, alert rules, probes, recipes, repositories, tools and watchdogs', () => {
  const KINDS = ['adr', 'alert', 'probe', 'recipe', 'repo', 'tool', 'watchdog'];
  const page = (kind, id, d = data, i = index) => r.COMPOSE[kind](i.get(r.key(kind, id)), d, i, eco);
  const cells = (spec) => spec.rows.map((row) => row.map(r.plain));
  const egoOf = (specs) => specs.find((s) => s.component === 'ego');

  it('gives every page of the seven kinds more data-derived sections than the stub gate asks', () => {
    for (const e of index.values()) {
      if (!KINDS.includes(e.kind)) continue;
      expect(pageDetail(e, data, index, eco), e.file).toBeGreaterThan(MIN_DETAIL);
    }
  });

  it('an alert rule names the services it fires for, the inverse of every service page', () => {
    for (const rule of m.alertRules(data).rules) {
      const onPage = section(page('alert', rule.alert), 'Services it fires for').rows.map((row) => row[0].entity);
      const fromServices = [...index.values()].filter((x) => x.kind === 'service'
        && r.serviceRelations(data, index, x.service).rules.some((y) => y.id === rule.alert)).map((x) => r.key('service', x.id));
      expect(onPage, rule.alert).toEqual(fromServices);
    }
  });

  it('a probe rule covers every blackbox probe, any other rule none, and both link group and severity', () => {
    const probe = page('alert', 'ProbeFailed');
    expect(section(probe, 'Blackbox probes it covers').items.map(r.plain)).toEqual(data.monitoring.blackbox.map((p) => p.name));
    const stack = page('alert', 'ConsulNoLeader');
    expect(section(stack, 'Blackbox probes it covers').items).toEqual([]);
    const ego = egoOf(stack);
    expect(ego.edges.map((x) => x.kind)).toEqual(expect.arrayContaining(['alert group', 'severity']));
    const same = cells(section(stack, 'Rules of the same severity in other groups'));
    expect(same.length).toBe(m.alertRules(data).rules.filter((x) => x.severity === 'page' && x.group !== 'hashistack').length);
  });

  it('a decision lists every decision in order, the rounds held and the terms that point here', () => {
    const specs = page('adr', '0006');
    expect(r.plain(section(specs, 'Facts').rows.find(([k]) => en(k) === 'Status')[1])).toBe('accepted');
    const all = section(specs, 'Every decision, in order').rows;
    expect(all.length).toBe(data.adrs.length);
    expect(all.find((row) => r.plain(row[0]) === '0006')[0]).toEqual({ b: '0006' });
    expect(all.find((row) => r.plain(row[0]) === '0001')[0].entity).toBe('adr:0001');
    expect(section(specs, 'Consensus rounds held').items.length).toBe(data.consensus.length);
    // The data links no round to a decision, so no page says one reviewed it.
    for (const a of data.adrs) expect(JSON.stringify(page('adr', a.id))).not.toMatch(/reviewed/i);
    const cited = data.glossary.filter((t) => t.see.includes('adr:0001')).map((t) => t.term);
    expect(section(page('adr', '0001'), 'Glossary terms that point here').items.map(r.plain)).toEqual(cited);
    expect(egoOf(page('adr', '0001')).edges.map((x) => x.kind)).toEqual(expect.arrayContaining(['next to', 'cited by']));
  });

  it('a round names the tools it raised, the inverse of every tool page, and claims no review of a decision', () => {
    const raisedIn = (t) => section(page('tool', t.tool), 'Facts').rows.find(([k]) => en(k) === 'Raised in')[1].entity;
    for (const [i] of data.consensus.entries()) {
      const id = String(i + 1);
      const specs = page('round', id);
      const raised = section(specs, 'Tools it raised');
      expect(raised.items.map(r.plain), id).toEqual(data.positioning.market.filter((t) => raisedIn(t) === `round:${id}`).map((t) => t.tool));
      // The tool links are data, set aside so the page is judged on its bilingual chrome.
      expect(raised.items.every((x) => 'aside' in x), id).toBe(true);
      expect(section(specs, 'Every decision of the project').items.length).toBe(data.adrs.length);
      expect(specs.some((s) => /reviewed/i.test(s.title || '')), id).toBe(false);
    }
  });

  it('a tool names the round that raised it, who raised it and every category; without that round it says so', () => {
    const t = data.positioning.market[0];
    const specs = page('tool', t.tool);
    const round = data.consensus.findIndex((c) => c.date === data.positioning.date) + 1;
    expect(section(specs, 'Facts').rows.find(([k]) => en(k) === 'Raised in')[1].entity).toBe(`round:${round}`);
    expect(cells(section(specs, 'Who raised it')).map((row) => row[0])).toEqual(t.voices);
    expect(section(specs, 'Who raised it').rows[0][1]).toContainEqual({ b: t.tool });
    const categories = section(specs, 'Every category, compared');
    expect(categories.rows.length).toBe(new Set(data.positioning.market.map((x) => x.category)).size);
    expect(cells(categories).find((row) => row[0] === t.category)[2]).toBe('its category');
    const moved = { ...data, positioning: { ...data.positioning, date: '1999-01-01' } };
    const mi = r.entities(moved, eco, docs);
    const alone = page('tool', t.tool, moved, mi);
    expect(section(alone, 'Facts').rows.find(([k]) => en(k) === 'Raised in')[1]).toBe('—');
    expect(egoOf(alone).edges.some((x) => x.kind === 'raised in')).toBe(false);
  });

  it('keeps every neighbour in the graph when two kinds share a title', () => {
    const ego = egoOf(page('probe', 'grafana'));
    expect(ego.nodes.find((n) => n.id === 'grafana (service)').href).toBe(index.get('service:grafana').file);
    for (const e of index.values()) {
      const g = KINDS.includes(e.kind) && egoOf(r.COMPOSE[e.kind](e, data, index, eco));
      if (!g) continue;
      const ids = g.nodes.map((n) => n.id);
      expect(new Set(ids).size, e.file).toBe(ids.length);
      expect(g.edges.length, e.file).toBe(ids.length - 1);
    }
  });

  it('a probe names what it reaches, the services it checks and the probes beside it', () => {
    for (const p of data.monitoring.blackbox) {
      const onPage = section(page('probe', p.name), 'Services it checks').items.map((x) => x.entity);
      const fromServices = [...index.values()].filter((x) => x.kind === 'service'
        && r.serviceRelations(data, index, x.service).probes.some((y) => y.id === p.name)).map((x) => r.key('service', x.id));
      expect(onPage, p.name).toEqual(fromServices);
    }
    const local = page('probe', 'meilisearch');
    const beside = section(local, 'Other probes of the same kind of place');
    expect(cells(beside).map((row) => row[0])).toEqual(data.monitoring.blackbox.filter((p) => !p.host && p.local && p.name !== 'meilisearch').map((p) => p.name));
    expect(beside.rows.length).toBeGreaterThan(0);
    expect(local.some((s) => s.component === 'bars')).toBe(false);
    const nas = page('probe', 'nas-dsm');
    expect(cells(section(nas, 'Other probes that reach nas')).map((row) => row[0])).toEqual(data.monitoring.blackbox.filter((p) => p.host === 'nas' && p.name !== 'nas-dsm').map((p) => p.name));
    expect(nas.find((s) => s.component === 'bars').items.map((x) => x.name)).toEqual(['nas']);
    // The core runs the probes and is the vantage: no bars to itself.
    expect(page('probe', 'core-ssh-lan').some((s) => s.component === 'bars')).toBe(false);
  });

  it('a recipe names the documents that tell you to run it and every group, its own linked too', () => {
    const scan = page('recipe', 'leak-scan');
    const docsOn = section(scan, 'Documents that tell you to run it').rows;
    expect(docsOn.length).toBeGreaterThan(0);
    for (const row of docsOn) expect(index.get(row[0].entity).text).toMatch(/just\s+leak-scan(?![\w-])/);
    const groups = section(scan, 'Every recipe group');
    expect(groups.rows.every((row) => row[0].entity.startsWith('facet:recipe-group/'))).toBe(true);
    expect(cells(groups).filter((row) => row[2] === 'its group').map((row) => row[0])).toEqual([data.recipes.find((x) => x.name === 'leak-scan').group]);
    const lone = page('recipe', 'default');
    expect(section(lone, 'Documents that tell you to run it').rows).toEqual([]);
    expect(egoOf(lone).edges.map((x) => x.kind)).toEqual(['group']);
  });

  it('a repository names its facets, the repositories beside it and every page that mentions it', () => {
    const specs = page('repo', 'homenet');
    const mentions = section(specs, 'Mentioned in').rows;
    expect(mentions.length).toBeGreaterThan(0);
    expect(mentions.every((row) => !row[0].entity.startsWith('facet:') && row[0].entity !== 'repo:homenet')).toBe(true);
    const langSec = section(specs, 'Other repositories in JavaScript');
    const lang = langSec.items.map(r.plain);
    expect(lang).toEqual(eco.repos.filter((x) => x.language === 'JavaScript' && x.name !== 'homenet').map((x) => x.name));
    // Facets and the repositories beside it are data, set aside so the page is judged on its chrome.
    expect(langSec.items.every((x) => 'aside' in x)).toBe(true);
    const repoFacts = section(specs, 'Facts').rows;
    for (const f of ['Host', 'Language', 'Source', 'Site']) expect(repoFacts.find(([k]) => en(k) === f)[1], f).toHaveProperty('aside');
    const shared = page('repo', 'algoglyph');
    for (const row of section(shared, 'Repositories that share a topic').rows) {
      expect(index.get(row[0].entity).repo.topics.some((t) => eco.repos.find((x) => x.name === 'algoglyph').topics.includes(t))).toBe(true);
    }
    const bare = eco.repos.find((x) => !x.language);
    const none = page('repo', bare.name);
    expect(section(none, 'Other repositories in its language').items).toEqual([]);
    expect(section(none, `Other repositories on ${bare.host}`).items.length).toBe(eco.repos.filter((x) => x.host === bare.host).length - 1);
    expect(egoOf(none).edges.map((x) => x.kind)).toContain('forge');
  });

  it('a watchdog names the pipeline rules it proves, the stack it stands behind and the other watchdogs', () => {
    const specs = page('watchdog', 'pi');
    expect(cells(section(specs, 'Alert rules of the pipeline it checks')).map((row) => row[0])).toEqual(m.alertRules(data).rules.filter((x) => x.group === 'pipeline').map((x) => x.alert));
    expect(section(specs, 'The monitoring stack it stands behind').items.map(r.plain)).toEqual(data.observability.services.map((x) => x.name));
    expect(section(specs, 'The other watchdogs it checks').items.map(r.plain)).toEqual(data.observability.watchdogs.filter((x) => x !== 'pi').map((x) => `on ${x}`));
    expect(specs.find((s) => s.component === 'bars').items.map((x) => x.name)).toEqual(['pi']);
  });

  it('finds the pages that mention a name, never the entity itself and never a facet', () => {
    const e = index.get(r.key('repo', 'homenet'));
    const found = r.mentionedIn(index, e, ['homenet']);
    expect(found.some((x) => x.kind === 'facet' || (x.kind === 'repo' && x.id === 'homenet'))).toBe(false);
    expect(r.mentionedIn(index, e, ['no-such-word-anywhere'])).toEqual([]);
  });
});
