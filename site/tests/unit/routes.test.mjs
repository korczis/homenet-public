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

vi.mock('next/navigation', () => ({ usePathname: () => '/homenet-public/host-core.html' }));

const read = (f) => JSON.parse(readFileSync(new URL(`../../../public/${f}`, import.meta.url), 'utf8'));
const data = read('homenet.json');
const eco = read('ecosystem.json');
const docs = readDocs(new URL('../../..', import.meta.url).pathname);
const index = r.entities(data, eco, docs);
const section = (specs, title) => specs.find((s) => s.title === title);

describe('one source for what a machine is watched by and what was measured', () => {
  it('gives the host page and the API entity the same alert rules and measurement, for every machine', () => {
    for (const h of data.hosts) {
      const specs = r.COMPOSE.host(index.get(r.key('host', h.name)), data, index, eco);
      const api = hostDetail(data, h.name);
      const onPage = section(specs, 'Alert rules that can fire here').rows.map((row) => r.plain(row[0]));
      expect(onPage, h.name).toEqual(api.alerts.map((a) => a.alert));
      expect(onPage, h.name).toEqual(m.alertsFor(data, h.name).map((a) => a.alert));
      const measured = specs.find((s) => /^Measured from /.test(s.title || ''));
      expect(Boolean(measured), h.name).toBe(api.measured !== null);
      if (api.measured) {
        expect(measured.rows.find(([k]) => k === 'Open TCP ports')[1], h.name).toBe(String(api.measured.services.length));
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
    doc: ds.length,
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
    expect(compose(oi, odd, 'probe', 'far')).toContain('"May page","no"');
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
