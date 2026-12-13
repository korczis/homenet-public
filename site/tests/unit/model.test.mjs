import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import * as m from '../../src/lib/model.mjs';

const data = JSON.parse(readFileSync(new URL('../../../public/homenet.json', import.meta.url), 'utf8'));
const eco = JSON.parse(readFileSync(new URL('../../../public/ecosystem.json', import.meta.url), 'utf8'));

describe('schema', () => {
  it('accepts the public schema and refuses anything else', () => {
    expect(m.assertSchema(data)).toBe(data);
    expect(() => m.assertSchema({ schema: 'x' })).toThrow(/expected schema/);
    expect(() => m.assertSchema(null)).toThrow(/expected schema/);
  });
});

describe('counts', () => {
  it('counts by key or function, unknown for empty, sorted by value then key', () => {
    expect(m.countBy([{ a: 'x' }, { a: 'y' }, { a: 'x' }, { a: '' }], 'a'))
      .toEqual([{ key: 'x', value: 2 }, { key: 'unknown', value: 1 }, { key: 'y', value: 1 }]);
    expect(m.countBy([1, 2, 3], (n) => (n % 2 ? 'odd' : 'even'))).toEqual([{ key: 'odd', value: 2 }, { key: 'even', value: 1 }]);
  });

  it('derives link kinds with cost and text', () => {
    const kinds = m.linkKinds(data);
    expect(kinds.reduce((n, k) => n + k.links, 0)).toBe(data.links.length);
    for (const k of kinds) expect(k.cost).toBe(data.links.find((l) => l.kind === k.kind).cost);
    const odd = m.linkKinds({ links: [{ from: 'a', to: 'b', kind: 'laser', cost: 3 }] });
    expect(odd[0].text).toBe('laser');
  });

  it('lists hosts and virtual nodes', () => {
    expect(m.hostNames(data).size).toBe(data.hosts.length);
    const ns = m.nodes(data);
    expect(ns.filter((n) => n.virtual).map((n) => n.name)).toEqual(['internet', 'tailnet']);
    expect(ns.length).toBe(data.hosts.length + 2);
  });

  it('summarises from the data alone', () => {
    const s = m.summary(data);
    expect(s.hosts).toBe(data.hosts.length);
    expect(s.links).toBe(data.links.length);
    expect(s.resolutions).toBe(data.consensus.reduce((n, c) => n + c.resolutions, 0));
    expect(s.probes).toBe(Object.values(data.monitoring.probes).reduce((a, b) => a + b, 0));
    expect(m.summary({ ...data, consensus: undefined }).rounds).toBe(0);
  });

  it('computes degree', () => {
    const d = m.degree(data);
    expect(Object.values(d).reduce((a, b) => a + b, 0)).toBe(2 * data.links.length);
  });
});

describe('shortest paths', () => {
  const g = { links: [
    { from: 'a', to: 'b', kind: 'wire', cost: 1 },
    { from: 'b', to: 'c', kind: 'wire', cost: 1 },
    { from: 'a', to: 'c', kind: 'wifi', cost: 5 },
    { from: 'c', to: 'd', kind: 'wire', cost: 1 },
  ] };

  it('finds the cheapest route and its hops', () => {
    const r = m.shortestPath(g, 'a', 'd');
    expect(r.path).toEqual(['a', 'b', 'c', 'd']);
    expect(r.cost).toBe(3);
    expect(r.hops.map((h) => h.kind)).toEqual(['wire', 'wire', 'wire']);
    expect(r.expansions).toBeGreaterThan(0);
  });

  it('respects allowed kinds and reports unreachable targets', () => {
    expect(m.shortestPath(g, 'a', 'c', ['wifi']).path).toEqual(['a', 'c']);
    expect(m.shortestPath(g, 'a', 'd', ['wifi'])).toBeNull();
    expect(m.shortestPath(g, 'a', 'a').path).toEqual(['a']);
  });

  it('breaks ties by name', () => {
    const t = { links: [{ from: 's', to: 'y', kind: 'w', cost: 1 }, { from: 's', to: 'x', kind: 'w', cost: 1 }, { from: 'x', to: 't', kind: 'w', cost: 1 }, { from: 'y', to: 't', kind: 'w', cost: 1 }] };
    expect(m.shortestPath(t, 's', 't').path).toEqual(['s', 'x', 't']);
  });

  it('finds single points of failure', () => {
    expect(m.chokepoints(g, 'a', 'd')).toEqual(['c']);
    expect(m.chokepoints(g, 'a', 'zz')).toEqual([]);
    const away = data.hosts.find((h) => h.attachment === 'tailnet').name;
    const nas = data.hosts.find((h) => h.role === 'nas').name;
    expect(m.chokepoints(data, away, nas).length).toBeGreaterThan(0);
  });
});

describe('graph elements and neighbours', () => {
  it('builds cytoscape elements, optionally filtered', () => {
    const all = m.graphElements(data, null);
    expect(all.filter((e) => e.data.source).length).toBe(data.links.length);
    const wires = m.graphElements(data, ['wire']);
    expect(wires.filter((e) => e.data.source).every((e) => e.data.kind === 'wire')).toBe(true);
    expect(all.find((e) => e.data.id === 'internet').classes).toBe('virtual');
  });

  it('lists neighbours by cost', () => {
    const n = m.neighbours(data, 'core');
    expect(n.length).toBe(data.links.filter((l) => l.from === 'core' || l.to === 'core').length);
    for (let i = 1; i < n.length; i += 1) expect(n[i].cost).toBeGreaterThanOrEqual(n[i - 1].cost);
  });
});

describe('split-horizon DNS', () => {
  const [primary, secondary] = data.dns.resolvers;
  const away = data.hosts.find((h) => h.attachment === 'tailnet').name;
  const home = data.hosts.find((h) => h.attachment === 'lan').name;
  const lanOnly = data.hosts.find((h) => !h.tailnet).name;

  it('answers a tailnet client from the tailnet view', () => {
    const r = m.dnsAnswer(data, { client: away, target: primary });
    expect(r).toMatchObject({ view: 'tailnet', resolver: primary, answer: 'its tailnet address', via: null });
    expect(r.fqdn).toBe(`${primary}.${data.dns.zone}`);
  });

  it('routes a tailnet client to a LAN-only host through a subnet router', () => {
    const r = m.dnsAnswer(data, { client: away, target: lanOnly });
    expect(r.answer).toBe('its LAN address');
    expect(r.via).toBe(primary);
    expect(m.dnsAnswer(data, { client: away, target: lanOnly, down: [primary] }).via).toBe(secondary);
    const noRouter = { ...data, hosts: data.hosts.map((h) => (data.dns.resolvers.includes(h.name) ? { ...h, tailnet: false } : h)) };
    expect(m.dnsAnswer(noRouter, { client: away, target: lanOnly }).via).toBeNull();
  });

  it('answers a LAN client from the LAN view', () => {
    expect(m.dnsAnswer(data, { client: home, target: primary }).answer).toBe('its LAN address');
    expect(m.dnsAnswer(data, { client: home, target: away }).answer).toBe('its tailnet address');
  });

  it('fails over and reports when every resolver is down', () => {
    expect(m.dnsAnswer(data, { client: home, target: primary, down: [primary] }).resolver).toBe(secondary);
    const none = m.dnsAnswer(data, { client: home, target: primary, down: data.dns.resolvers });
    expect(none.resolver).toBeNull();
    expect(none.answer).toMatch(/every resolver is down/);
  });

  it('refuses unknown hosts', () => {
    expect(() => m.dnsAnswer(data, { client: 'nope', target: primary })).toThrow(/unknown host nope/);
    expect(() => m.dnsAnswer(data, { client: home, target: 'nope' })).toThrow(/unknown host nope/);
  });
});

describe('observability and decisions', () => {
  it('derives series from hosts and monitoring', () => {
    const o = m.observability(data);
    expect(o.hostsByRole.reduce((a, b) => a + b, 0)).toBe(data.hosts.length);
    expect(o.os.reduce((n, x) => n + x.value, 0)).toBe(data.hosts.length);
    expect(o.probes.reduce((n, p) => n + p.value, 0)).toBe(m.summary(data).probes);
    expect(m.observability({ ...data, monitoring: { page_roles: [], probes: { a: 1, b: 1 } } }).probes.map((p) => p.kind)).toEqual(['a', 'b']);
    expect(m.groupHosts(data, 'os').reduce((n, g) => n + g.value, 0)).toBe(data.hosts.length);
  });

  it('writes the decisions Markdown', () => {
    const md = m.decisionsMarkdown(data);
    for (const a of data.adrs) expect(md).toContain(`| ${a.id} | ${a.title} | ${a.status} |`);
    expect(md).toContain(`Consensus round ${data.consensus[0].date}`);
    expect(m.decisionsMarkdown({ ...data, consensus: undefined })).not.toContain('Consensus round');
  });

  it('tallies verdicts', () => {
    const t = m.verdictTally({ voices: [
      { kind: 'review', verdicts: 'agree-with-changes / disagree / approve' },
      { kind: 'peer', verdicts: 'approve with conditions' },
      { kind: 'review', verdicts: 'none: refused' },
      { kind: 'decision', verdicts: 'wanted' },
    ] });
    expect(t).toEqual({ approve: 1, changes: 2, disagree: 1, none: 1, decision: 1 });
  });
});

describe('URL state', () => {
  const defaults = { kinds: ['a', 'b'], layout: 'tree', node: '' };

  it('reads defaults, scalars and lists', () => {
    expect(m.readState('', defaults)).toEqual(defaults);
    expect(m.readState('?kinds=a&layout=rings&node=x', defaults)).toEqual({ kinds: ['a'], layout: 'rings', node: 'x' });
    expect(m.readState('?kinds=', defaults).kinds).toEqual([]);
  });

  it('merges into the query and drops defaults', () => {
    expect(m.writeState('?tour=1', { kinds: ['a'], layout: 'tree' }, defaults)).toBe('?tour=1&kinds=a');
    expect(m.writeState('?kinds=a', { kinds: ['a', 'b'] }, defaults)).toBe('');
    expect(m.writeState('', { node: 'x', extra: null }, defaults)).toBe('?node=x');
    expect(m.writeState('', { node: 3 }, { node: '' })).toBe('?node=3');
  });
});

describe('ecosystem', () => {
  it('builds the graph around the centre', () => {
    const g = m.ecosystemGraph(eco, eco.center);
    expect(g.nodes.find((n) => n.center).name).toBe(eco.center);
    expect(g.edges.length).toBe(eco.relations.length);
    expect(g.kinds.reduce((n, k) => n + k.value, 0)).toBe(eco.relations.length);
    expect(m.ecosystemGraph(eco).center).toBe('homenet');
  });

  it('drops relations to unknown repositories and refuses a wrong schema', () => {
    const g = m.ecosystemGraph({ ...eco, relations: [...eco.relations, { from: 'x', to: 'y', kind: 'k' }] }, eco.center);
    expect(g.edges.length).toBe(eco.relations.length);
    expect(() => m.ecosystemGraph({ schema: 'no' })).toThrow(/expected schema/);
    expect(() => m.ecosystemGraph(null)).toThrow(/expected schema/);
  });

  it('lays out rings by hop distance, unreachable outside', () => {
    const pos = m.ringLayout(['c', 'a', 'b', 'z'], [{ from: 'a', to: 'c' }, { from: 'b', to: 'a' }, { from: 'q', to: 'c' }], 'c', 100);
    expect(pos.c).toEqual({ x: 0, y: 0 });
    expect(Math.round(Math.hypot(pos.a.x, pos.a.y))).toBe(100);
    expect(Math.round(Math.hypot(pos.b.x, pos.b.y))).toBe(200);
    expect(Math.round(Math.hypot(pos.z.x, pos.z.y))).toBe(300);
    expect(m.ringLayout(['c'], [], 'c')).toEqual({ c: { x: 0, y: 0 } });
  });
});
