// The route layer is the law of the site: every entity of the data has its own page, every page is
// composed from data-driven components, and every internal link on every page resolves to a page
// that exists. These tests hold that over the real public data and over edge cases.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import * as r from '../../src/lib/routes.mjs';
import * as c from '../../src/lib/components.mjs';
import { apiPage } from '../../src/lib/apipage.mjs';
import { measuredPage } from '../../src/lib/measuredpage.mjs';
import { PAGES } from '../../src/lib/pages.mjs';

const data = JSON.parse(readFileSync(new URL('../../../public/homenet.json', import.meta.url), 'utf8'));
const eco = JSON.parse(readFileSync(new URL('../../../public/ecosystem.json', import.meta.url), 'utf8'));
const index = r.entities(data, eco);
const files = new Set([...PAGES.map((p) => p.file), ...r.KINDS.map((k) => k.index), ...[...index.values()].map((e) => e.file)]);
const pageOf = (e) => c.renderSections(r.COMPOSE[e.kind](e, data, index, eco));
const internal = (html) => [...html.matchAll(/href="([^"#?]+\.html)[^"]*"/g)].map((m) => m[1]);

describe('routes', () => {
  it('gives every entity of the data its own page', () => {
    const n = r.counts(index);
    expect(n.host).toBe(data.hosts.length);
    expect(n.link).toBe(data.links.length);
    expect(n.alert).toBe(data.observability.alerts.length);
    expect(n.adr).toBe(data.adrs.length);
    expect(n.round).toBe(data.consensus.length);
    expect(n.tool).toBe(data.positioning.market.length);
    expect(n.repo).toBe(eco.repos.length);
    expect(n.node).toBe(2);
    expect(n.port).toBe(new Set(data.measured.hosts.flatMap((h) => h.services.map((s) => s.port))).size);
    for (const k of r.KINDS) expect(n[k.kind], k.kind).toBeGreaterThan(0);
    expect(new Set([...index.values()].map((e) => e.file)).size).toBe(index.size);
  });

  it('composes every page from components, and every internal link resolves', () => {
    for (const e of index.values()) {
      const html = pageOf(e);
      expect(html.length, e.file).toBeGreaterThan(200);
      for (const href of internal(html)) expect(files.has(href), `${e.file} -> ${href}`).toBe(true);
    }
    for (const k of r.KINDS) {
      const html = c.renderSections([r.catalogue(index, k.kind)]);
      expect(html).toContain(`id="catalogue-${k.kind}"`);
      for (const href of internal(html)) expect(files.has(href), `${k.index} -> ${href}`).toBe(true);
    }
  });

  it('names, links, crumbs, pages and searches', () => {
    expect(r.slug('A b/C')).toBe('a-b-c');
    expect(r.file('host', 'core')).toBe('host-core.html');
    expect(r.vertexKind(data, 'core')).toBe('host');
    expect(r.vertexKind(data, 'internet')).toBe('node');
    expect(r.linkTo(index, 'host', 'core')).toContain('href="host-core.html"');
    expect(r.linkTo(index, 'host', 'nowhere', '<x>')).toBe('&lt;x&gt;');
    const hosts = [...index.values()].filter((e) => e.kind === 'host');
    expect(r.pager(index, hosts[0]).prev).toBe(null);
    expect(r.pager(index, hosts.at(-1)).next).toBe(null);
    expect(r.pager(index, hosts[1]).prev.id).toBe(hosts[0].id);
    expect(r.crumbs(hosts[0])).toEqual([{ title: 'Machines', href: 'machines.html' }, { title: hosts[0].title }]);
    const s = r.searchIndex(index, PAGES);
    expect(s.length).toBe(PAGES.length + r.KINDS.length + index.size);
    expect(s.find((x) => x.h === 'host-core.html').k).toBe('Machine');
    const core = data.hosts.find((h) => h.name === 'core');
    expect(r.alertsFor(data, core).length).toBeGreaterThan(0);
    expect(r.measuredOf(data, 'core').name).toBe('core');
    expect(r.measuredOf({ ...data, measured: null }, 'core')).toBe(null);
  });

  it('covers the edges: nothing measured, offline, empty sections', () => {
    const bare = { ...data, measured: null, paths: { paths: [] } };
    const idx = r.entities(bare, { repos: [], relations: [] });
    expect(r.counts(idx).port).toBe(0);
    for (const e of idx.values()) expect(c.renderSections(r.COMPOSE[e.kind](e, bare, idx, { relations: [] }))).not.toContain('Open ports (nmap');
    const lone = { ...data, hosts: data.hosts.map((h) => ({ ...h, services: undefined, agent: false })), observability: { ...data.observability, alerts: [] } };
    const li = r.entities(lone, eco);
    const host = li.get('host:core');
    expect(c.renderSections(r.COMPOSE.host(host, lone, li, eco))).toContain('No declared services.');
    const offline = data.measured.hosts.find((h) => !h.up);
    expect(c.renderSections(r.COMPOSE.host(index.get(`host:${offline.name}`), data, index, eco))).toContain('does not answer');
    const silent = { ...data, measured: { ...data.measured, hosts: data.measured.hosts.map((h) => ({ ...h, lan: h.lan && { ...h.lan, hops: [] }, tailnet: null, system: h.system && { ...h.system, kernel: null, disk_used_pct: null, cores: null } })) } };
    const si = r.entities(silent, eco);
    const html = c.renderSections(r.COMPOSE.host(si.get('host:core'), silent, si, eco));
    expect(html).not.toContain('data-component="hops"');
    expect(html).toContain('withheld: it carries a private name');
    const solo = { ...data, positioning: { ...data.positioning, market: [data.positioning.market[0]], round: 99 } };
    const so = r.entities(solo, eco);
    expect(c.renderSections(r.COMPOSE.tool(so.get(`tool:${solo.positioning.market[0].tool}`), solo, so, eco))).toContain('The only tool of its category.');
    expect(c.renderSections(r.COMPOSE.round(so.get('round:1'), solo, so, eco))).toContain('No resolutions published for this round.');
    const loneRepo = { repos: [{ name: 'x', host: 'github', url: 'https://github.com/o/x', description: '', language: '', pages: '', supervised: false }], relations: [] };
    const ri = r.entities(data, loneRepo);
    expect(c.renderSections(r.COMPOSE.repo(ri.get('repo:x'), data, ri, loneRepo))).toContain('No reviewed relation.');
  });
});

describe('components', () => {
  it('renders every component, empty ones included', () => {
    expect(c.dataTable({ title: 'T', headers: ['A'], rows: [], empty: 'none' })).toContain('data-empty');
    const t = c.dataTable({ title: 'T', search: true, sort: true, headers: ['A'], rows: [['1'], ['x'.repeat(60)]] });
    expect(t).toContain('data-table-search');
    expect(t).toContain('data-sort="0"');
    expect(t).toContain('min-w-[16rem]');
    expect(c.dataTable({ title: 'T', subtitle: 'S', headers: ['A'], rows: [['1']] })).not.toContain('data-table-search');
    const html = c.renderSections([
      { component: 'badges', title: 'B', items: [], empty: 'no' },
      { component: 'actions', title: 'A', items: [['x', 'y.html']] },
      { component: 'bars', id: 'b', title: 'Bars', label: 'L', unit: ' ms', series: ['a'], items: [{ name: 'n', href: 'h.html', values: [null] }] },
      { component: 'hops', id: 'h', title: 'Hops', label: 'L', series: [{ name: 's', hops: [{ name: 'a', rtt_ms: null, href: null }, { name: 'b', rtt_ms: 1, href: 'b.html' }] }] },
    ]);
    expect(html).toContain('data-component="bars"');
    expect(html).toContain('a: no answer');
    expect(html).toContain('n</a>: a none');
  });
});

describe('derived pages', () => {
  it('lists every endpoint and tool, and what was measured', () => {
    expect(apiPage(data)).toContain('data-endpoint');
    expect(apiPage(data)).toContain('data-tool');
    expect(measuredPage(data, index)).toContain('data-component="hops"');
    expect(measuredPage({ ...data, measured: null }, index)).toContain('Nothing measured is published yet');
  });
});
