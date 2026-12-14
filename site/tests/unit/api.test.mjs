import { describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import * as a from '../../src/lib/api.mjs';
import { alertRules, nodes } from '../../src/lib/model.mjs';
import { PAGES, PAGES_URL } from '../../src/lib/site.mjs';
import { pageUrl } from '../../src/lib/links.mjs';
import { KINDS, entities } from '../../src/lib/routes.mjs';
import { readData } from '../../src/lib/source.mjs';
import { writeApi } from '../../scripts/api.mjs';
import { scanText } from '../../scripts/leak-gate.mjs';

// The tests below build their own measured section (withMeasured); the published data, which
// now carries the real one, is checked on its own in 'serves the real measured section'.
const { data: published, eco } = readData();
const { measured: _measured, ...data } = published;
const built = { schema: data.schema, commit: 'c0ffee' };
const [h0, h1] = data.hosts.map((h) => h.name);

// The optional measured section the private side may add, built from public names only.
function withMeasured(d) {
  const hop = (name, rtt) => ({ name, rtt_ms: rtt });
  const leg = (name) => ({ rtt_ms: { min: 1, avg: 1.5, max: 2 }, loss: 0, hops: [hop(name, 1.5)] });
  return {
    ...d,
    measured: {
      vantage: h0,
      measured_at: '2026-12-14T00:00:00Z',
      tools: ['ping', 'traceroute'],
      hosts: [
        { name: h1, up: true, lan: leg(h1), tailnet: null, services: [{ port: 22, proto: 'tcp', name: 'ssh' }] },
        { name: h0, up: false, lan: null, tailnet: null, services: [] },
      ],
      internet: { hops: [hop(null, null), hop('internet', 9.5)] },
    },
  };
}

describe('api files', () => {
  const files = a.apiFiles(data, eco, built);

  it('writes one file per host and every collection, all valid against the OpenAPI document', () => {
    expect(a.check(files)).toBe(files);
    const hostFiles = data.hosts.map((h) => `api/hosts/${h.name}.json`);
    for (const f of ['api/health.json', 'api/hosts.json', 'api/links.json', 'api/paths.json',
      'api/alerts.json', 'api/decisions.json', 'api/openapi.json', 'api/index.json', 'llms.txt',
      ...hostFiles]) {
      expect(files[f], f).toBeDefined();
    }
    expect(files['api/measured.json']).toBeUndefined();
    expect(files['api/index.json'].files).toEqual(Object.keys(files).sort());
    expect(files['api/health.json']).toEqual({ status: 'ok', service: 'homenet', schema: data.schema, commit: 'c0ffee' });
    expect(files['api/hosts.json'].total).toBe(data.hosts.length);
    expect(files['api/links.json'].nodes.length).toBe(nodes(data).length);
    expect(files['api/alerts.json'].total).toBe(alertRules(data).rules.length);
    expect(files['api/decisions.json'].accepted).toBe(data.adrs.filter((x) => x.status === 'accepted').length);
    expect(files['api/paths.json'].total).toBe(data.paths.paths.length);
  });

  it('names every JSON file in the OpenAPI document and nothing else', () => {
    const doc = files['api/openapi.json'];
    expect(doc.openapi).toBe('3.1.0');
    expect(doc['x-revision']).toBe('c0ffee');
    const json = Object.keys(files).filter((f) => f.endsWith('.json'));
    const described = new Set(json.map(a.componentOf));
    const components = Object.values(doc.paths).map((p) => p.get.responses[200].content['application/json'].schema.$ref.split('/').pop());
    expect(new Set(components)).toEqual(described);
    expect(doc.paths['/api/hosts/{name}.json'].get.parameters[0].schema.enum).toEqual(data.hosts.map((h) => h.name));
    for (const c of components) expect(doc.components.schemas[c], c).toBeDefined();
  });

  it('publishes nothing the leak gate refuses', () => {
    for (const [f, body] of Object.entries(files)) {
      const text = typeof body === 'string' ? body : JSON.stringify(body);
      expect(scanText(text), f).toEqual({ ipv4: 0, ipv6: 0, mac: 0 });
    }
  });

  it('serves the real measured section, valid against its schema', () => {
    const f = a.apiFiles(published, eco, built);
    expect(f['api/measured.json']).toEqual(published.measured);
  });

  it('serves the measured section when the data carries one', () => {
    const m = withMeasured(data);
    const f = a.check(a.apiFiles(m, eco, built));
    expect(f['api/measured.json']).toEqual(m.measured);
    expect(f['api/openapi.json'].paths['/api/measured.json']).toBeDefined();
    expect(f['llms.txt']).toContain('api/measured.json');
    expect(f[`api/hosts/${h1}.json`].measured.up).toBe(true);
    expect(f[`api/hosts/${data.hosts[2].name}.json`].measured).toBeNull();
  });

  it('refuses a host name that cannot name a file, and a file no path describes', () => {
    const bad = { ...data, hosts: [...data.hosts, { ...data.hosts[0], name: '../x' }] };
    expect(() => a.apiFiles(bad, eco, built)).toThrow(/cannot name a file/);
    expect(a.componentOf('api/hosts/.x.json')).toBeNull();
    expect(() => a.check({ ...files, 'api/extra.json': {} })).toThrow('api/extra.json: no OpenAPI path');
    const wrong = { ...files, 'api/health.json': { ...files['api/health.json'], status: 'down' } };
    expect(() => a.check(wrong)).toThrow('api/health.json: $.status: not one of ok');
  });

  it('writes llms.txt from the pages, the API and the tools', () => {
    const txt = files['llms.txt'];
    expect(txt.startsWith('# homenet\n\n> ')).toBe(true);
    for (const pg of PAGES) expect(txt).toContain(`(${pageUrl(pg.id)})`);
    for (const t of a.TOOLS) expect(txt).toContain(`- ${t.name}(`);
    expect(txt).toContain(a.MCP_COMMAND);
    expect(txt).toContain(`${eco.repos.length} related public repositories`);
    const plain = a.llmsTxt({ ...data, positioning: undefined }, eco, built);
    expect(plain).toContain('> homenet documents one owner');
  });

  it('writes the files into the build output', () => {
    const out = mkdtempSync(join(tmpdir(), 'api-'));
    const written = writeApi(out, data, eco, built);
    expect(written).toEqual(Object.keys(files));
    expect(JSON.parse(readFileSync(join(out, 'api/hosts.json'), 'utf8'))).toEqual(files['api/hosts.json']);
    expect(readFileSync(join(out, 'api/health.json'), 'utf8').endsWith('}\n')).toBe(true);
    expect(readFileSync(join(out, 'llms.txt'), 'utf8')).toBe(files['llms.txt']);
  });
});

describe('one table of API paths (FILES)', () => {
  // A file is published only with its OpenAPI path and its llms.txt line: the three are compared.
  const check = (d) => {
    const f = a.apiFiles(d, eco, built);
    const doc = f['api/openapi.json'];
    const txt = f['llms.txt'];
    const json = Object.keys(f).filter((x) => x.endsWith('.json'));
    const declared = a.filesOf(d).map((x) => x.path);
    expect(Object.keys(doc.paths)).toEqual(declared);
    for (const rel of json) {
      const owner = a.FILES.find((x) => x.component === a.componentOf(rel));
      expect(owner, rel).toBeDefined();
      expect(declared, rel).toContain(owner.path);
    }
    for (const p of declared) {
      const fixed = !p.includes('{');
      expect(txt, p).toContain(fixed ? `- [${p.slice(1)}](${PAGES_URL}${p.slice(1)}): ` : `- ${p.slice(1)} for `);
      if (fixed) expect(f[p.slice(1)], p).toBeDefined();
      else expect(json.some((rel) => a.componentOf(rel) === a.FILES.find((x) => x.path === p).component), p).toBe(true);
    }
    expect(a.paths(d).map(([p]) => p)).toEqual(declared);
  };

  it('writes, describes and lists the same paths, with or without a measured section', () => {
    check(data);
    check(withMeasured(data));
    expect(a.filesOf(data).some((x) => x.path === '/api/measured.json')).toBe(false);
  });

  it('declares every path once, with its schema, summary and tag', () => {
    expect(new Set(a.FILES.map((x) => x.path)).size).toBe(a.FILES.length);
    const defs = a.schemas();
    for (const x of a.FILES) {
      expect(defs[x.component], x.path).toBeDefined();
      expect(x.summary.length, x.path).toBeGreaterThan(5);
      expect(['site', 'hosts'], x.path).toContain(x.tag);
    }
    expect(a.FILES.filter((x) => x.last).map((x) => x.path)).toEqual(['/api/index.json']);
  });
});

describe('api/project.json', () => {
  const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
  const stack = a.stackOf(pkg);
  const files = a.check(a.apiFiles(published, eco, built, { stack }));
  const p = files['api/project.json'];

  it('names the project for a fleet hub: site, public repository, trunk, revision and production check', () => {
    expect(p).toMatchObject({
      name: 'homenet', url: PAGES_URL, repo: 'https://github.com/korczis/homenet-public', trunk: 'main',
      revision: 'c0ffee', verify: 'Verify production', summary: published.positioning.statement,
    });
  });

  it('derives the stack from package.json', () => {
    expect(p.stack.map((x) => x.name)).toEqual(Object.keys(pkg.dependencies).sort());
    expect(p.stack.find((x) => x.name === 'next').version).toBe(pkg.dependencies.next);
    expect(a.stackOf({})).toEqual([]);
    expect(a.stackOf(null)).toEqual([]);
    expect(a.apiFiles(data, eco, built)['api/project.json'].stack).toEqual([]);
  });

  it('gives every kind its count, its catalogue page and its API file', () => {
    expect(p.kinds.map((k) => k.kind)).toEqual(KINDS.map((k) => k.kind));
    const index = entities(published, eco);
    for (const k of p.kinds) {
      expect(k.count, k.kind).toBe([...index.values()].filter((e) => e.kind === k.kind).length);
      expect(k.catalogue).toBe(`${PAGES_URL}${KINDS.find((x) => x.kind === k.kind).index}`);
      expect(files[k.api.slice(PAGES_URL.length)], k.api).toBeDefined();
    }
    expect(files['llms.txt']).toContain(`- [api/project.json](${PAGES_URL}api/project.json): `);
    expect(files['api/openapi.json'].paths['/api/project.json'].get.responses[200].content['application/json'].schema.$ref).toBe('#/components/schemas/Project');
    expect(a.project({ data: { ...data, positioning: undefined }, eco, built }).summary).toMatch(/^homenet documents one owner/);
  });
});

describe('api functions', () => {
  it('describes one host: neighbours, paths, alerts', () => {
    const route = data.paths.paths[0];
    const d = a.hostDetail(data, route.from);
    expect(d.host.name).toBe(route.from);
    expect(d.paths.from.some((r) => r.to === route.to && typeof r.cost === 'number')).toBe(true);
    expect(d.measured).toBeNull();
    expect(() => a.hostOf(data, 'nope')).toThrow(/unknown host nope; known: /);
  });

  it('lists the alert rules that can fire for a machine, and whether they page', () => {
    const named = alertRules(data).rules.find((r) => !/\$labels\.public_name/.test(r.summary)
      && data.hosts.some((h) => new RegExp(`\\b${h.name}\\b`).test(r.summary)));
    const host = data.hosts.find((h) => new RegExp(`\\b${h.name}\\b`).test(named.summary));
    expect(a.hostAlerts(data, host.name).map((x) => x.alert)).toContain(named.alert);
    const quiet = data.hosts.find((h) => !h.pages);
    const loud = data.hosts.find((h) => h.pages);
    const pageRule = a.hostAlerts(data, quiet.name).find((x) => x.severity === 'page');
    expect(pageRule.pages).toBe(false);
    expect(a.hostAlerts(data, loud.name).find((x) => x.alert === pageRule.alert).pages).toBe(true);
    expect(a.hostAlerts(data, quiet.name).every((x) => !x.text.includes('‹machine›'))).toBe(true);
  });

  it('routes, answers DNS, filters alerts, and summarises decisions', () => {
    expect(a.route(data, h0, 'internet').path.at(-1)).toBe('internet');
    expect(() => a.route(data, h0, 'nowhere')).toThrow('unknown node nowhere');
    expect(() => a.route(data, h0, 'internet', ['no-such-kind'])).toThrow(/no path .* over no-such-kind/);
    expect(() => a.route({ ...data, links: [...data.links, { from: 'island', to: 'island', kind: 'wire', cost: 1 }] }, h0, 'island'))
      .toThrow(`no path from ${h0} to island`);
    const [r0] = data.dns.resolvers;
    expect(a.dns(data, h0, h1)).toMatchObject({ client: h0, target: h1, down: [], resolver: r0 });
    const sev = alertRules(data).severities[0];
    const list = a.alertList(data, sev);
    expect(list.alerts.every((r) => r.severity === sev)).toBe(true);
    expect(list.by_severity.reduce((n, x) => n + x.value, 0)).toBe(alertRules(data).rules.length);
    expect(a.decisions({ ...data, consensus: undefined }).consensus).toEqual([]);
  });

  it('reads the measured hops of a machine and of the internet', () => {
    const m = withMeasured(data);
    expect(a.measuredHops(m, h1)).toMatchObject({ name: h1, vantage: h0, up: true, tailnet: null });
    expect(a.measuredHops(m, h1).lan[0].name).toBe(h1);
    expect(a.measuredHops(m, h0)).toMatchObject({ up: false, lan: null });
    expect(a.measuredHops(m, 'internet').internet).toHaveLength(2);
    expect(() => a.measuredHops(m, 'nope')).toThrow('no measurement of nope');
    expect(() => a.measuredHops(data, h1)).toThrow(/measured is absent/);
  });

  it('validates the JSON Schema subset it uses', () => {
    const defs = { N: { type: 'integer' } };
    const v = (s, x) => a.validate(s, x, defs);
    expect(v({ $ref: '#/components/schemas/X' }, 1)).toBe('$: unresolved #/components/schemas/X');
    expect(v({ $ref: '#/components/schemas/N' }, 'a')).toBe('$: expected integer');
    expect(v({ anyOf: [{ type: 'null' }, { type: 'string' }] }, 2)).toBe('$: expected null; $: expected string');
    expect(v({ anyOf: [{ type: 'null' }, { type: 'string' }] }, null)).toBeNull();
    expect(v({ allOf: [{ type: 'object', required: ['a'] }] }, {})).toBe('$: missing a');
    expect(v({ type: 'array', items: { type: 'number' } }, [1, 'x'])).toBe('$[1]: expected number');
    expect(v({ type: 'object', properties: { a: { type: 'boolean' } } }, { a: 1 })).toBe('$.a: expected boolean');
    expect(v({ type: 'object', properties: {}, additionalProperties: false }, { b: 1 })).toBe('$: unexpected b');
    expect(v({ type: 'object' }, { b: 1 })).toBeNull();
    expect(v({ enum: ['x'] }, 'y')).toBe('$: not one of x');
  });

  it('runs every tool through callTool, refusing unknown tools and bad arguments', () => {
    const m = withMeasured(data);
    expect(a.callTool(m, 'list_hosts').total).toBe(data.hosts.length);
    expect(a.callTool(m, 'get_host', { name: h0 }).host.name).toBe(h0);
    expect(a.callTool(m, 'shortest_path', { from: h0, to: 'internet' }).cost).toBeGreaterThan(0);
    expect(a.callTool(m, 'dns_answer', { client: h0, target: h1, down: data.dns.resolvers }).resolver).toBeNull();
    expect(a.callTool(m, 'list_alerts', {}).total).toBe(alertRules(data).rules.length);
    expect(a.callTool(m, 'measured_hops', { name: 'internet' }).internet).toHaveLength(2);
    expect(() => a.callTool(m, 'nope')).toThrow('unknown tool nope');
    expect(() => a.callTool(m, 'get_host', {})).toThrow('arguments: missing name');
    expect(() => a.callTool(m, 'get_host', { name: h0, extra: 1 })).toThrow('arguments: unexpected extra');
  });
});
