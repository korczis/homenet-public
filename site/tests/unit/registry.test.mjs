// The one registry of the machine-facing surfaces (src/lib/registry.mjs): entity tables, SQL
// over them in sql.js, the example queries, what-if, the generated tools and their WebMCP shape.
import { describe, expect, it } from 'vitest';
import initSqlJs from 'sql.js';
import * as r from '../../src/lib/registry.mjs';
import { TOOLS, callTool } from '../../src/lib/api.mjs';
import { KINDS, docIndex, entities } from '../../src/lib/routes.mjs';
import { readDocs } from '../../src/lib/docs-source.mjs';
import { nodes, shortestPath } from '../../src/lib/model.mjs';
import { readData, rootOf } from '../../src/lib/source.mjs';

const { data, eco } = readData();
const docs = docIndex(readDocs(rootOf()));
const SQL = await initSqlJs();
const list = r.tables(data, eco, docs);

describe('entity tables', () => {
  it('has one table per kind, every entity a row with its page', () => {
    const index = entities(data, eco, docs);
    expect(list.map((t) => t.name)).toEqual(KINDS.map(r.toolName));
    for (const t of list) {
      expect(t.total).toBe([...index.values()].filter((e) => e.kind === t.kind).length);
      expect(t.columns.slice(0, 4).map((c) => c.name)).toEqual(['id', 'title', 'lead', 'page']);
      for (const row of t.rows) expect(Object.keys(row)).toEqual(t.columns.map((c) => c.name));
    }
    const machines = list.find((t) => t.kind === 'host');
    expect(machines.columns.find((c) => c.name === 'tailnet').type).toBe('INTEGER');
    expect(machines.rows[0].page).toBe(`host-${data.hosts[0].name}.html`);
  });

  it('flattens lists, objects and missing values, and types the columns', () => {
    const index = new Map([
      ['x:a', { kind: 'x', id: 'a', title: 'A', lead: 'l', file: 'x-a.html', text: 't', rec: { f: 1.5, list: [{ a: 1 }, 'b'], obj: { k: 1 }, nul: null }, skip: [1] }],
      ['x:b', { kind: 'x', id: 'b', title: 'B', lead: 'l', file: 'x-b.html', rec: { f: 2, only: 'here' } }],
    ]);
    const t = r.entityTable(index, { kind: 'x', label: 'X', plural: 'Xs', index: 'xs.html' });
    expect(t.rows[0]).toEqual({ id: 'a', title: 'A', lead: 'l', page: 'x-a.html', f: 1.5, list: '{"a":1}, b', obj: '{"k":1}', nul: null, only: null });
    expect(Object.fromEntries(t.columns.map((c) => [c.name, c.type]))).toMatchObject({ f: 'REAL', nul: 'TEXT', only: 'TEXT' });
    expect(r.ident('from')).toBe('"from"');
    expect(r.ident('a"b')).toBe('"a""b"');
    expect(r.ident('role')).toBe('role');
  });
});

describe('sql', () => {
  it('answers a query over every table, with booleans as integers', () => {
    const out = r.runQuery(SQL, list, 'SELECT COUNT(*) AS n FROM machines WHERE tailnet = 1;');
    expect(out).toEqual({ sql: 'SELECT COUNT(*) AS n FROM machines WHERE tailnet = 1', columns: ['n'], total: 1, rows: [[data.hosts.filter((h) => h.tailnet).length]], truncated: false });
    expect(r.runQuery(SQL, list, 'SELECT 1 WHERE 0').rows).toEqual([]);
    expect(r.runQuery(SQL, list, 'SELECT 1; SELECT 2 AS two').columns).toEqual(['two']);
  });

  it('caps the rows, refuses anything but a query, and needs its engine', () => {
    const big = r.runQuery(SQL, list, 'WITH RECURSIVE c(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM c WHERE x < 1500) SELECT x FROM c');
    expect(big).toMatchObject({ total: 1500, truncated: true });
    expect(big.rows).toHaveLength(r.MAX_ROWS);
    expect(() => r.runQuery(SQL, list, 'DROP TABLE machines')).toThrow('only one SELECT or WITH query is allowed');
    expect(() => r.runQuery(SQL, list, undefined)).toThrow('only one SELECT');
    expect(() => r.runQuery(SQL, list, 'SELECT nope FROM machines')).toThrow('no such column: nope');
    expect(() => r.runQuery(undefined, list, 'SELECT 1')).toThrow('query needs the SQLite engine');
  });

  it('derives example queries from the tables, and every one runs', () => {
    const examples = r.queryExamples(list);
    expect(examples[0].sql).toMatch(/^SELECT \* FROM \w+ LIMIT 20$/);
    expect(examples.some((x) => x.sql.includes('GROUP BY'))).toBe(true);
    expect(examples.some((x) => x.sql.includes(' JOIN '))).toBe(true);
    for (const x of examples) expect(() => r.runQuery(SQL, list, x.sql), x.sql).not.toThrow();
  });
});

describe('what if', () => {
  it('finds the routes a node takes with it and the routes that get longer', () => {
    const down = r.WHAT_IF_TOOL.example(data).down;
    const out = r.whatIf(data, down);
    expect(out.pairs).toBe(out.lost.length + out.longer.length + out.unchanged);
    for (const l of out.lost) expect(shortestPath(data, l.from, l.to)).not.toBeNull();
    for (const l of out.longer) expect(l.after).toBeGreaterThan(l.before);
    expect(r.whatIf(data, [])).toMatchObject({ lost: [], longer: [], from: null });
    const from = data.hosts[0].name;
    const one = r.whatIf(data, [`${data.links[0].from}--${data.links[0].to}`], from);
    expect(one.from).toBe(from);
    expect(one.pairs).toBe(nodes(data).length - 1);
  });

  it('skips pairs that had no route, and refuses unknown names', () => {
    const island = { ...data, hosts: [...data.hosts, { ...data.hosts[0], name: 'island' }] };
    expect(r.whatIf(island, [], 'island')).toMatchObject({ lost: [], longer: [] });
    expect(() => r.whatIf(data, ['nope'])).toThrow('unknown node or link nope');
    expect(() => r.whatIf(data, [], 'nope')).toThrow('unknown node nope');
  });
});

describe('tools', () => {
  it('every tool answers its own example, derived from the data', () => {
    for (const t of TOOLS) {
      const args = t.example(data, eco, docs);
      expect(() => callTool(data, t.name, args, { eco, docs, SQL }), t.name).not.toThrow();
    }
    const none = { ...data, measured: undefined };
    expect(TOOLS.find((t) => t.name === 'measured_hops').example(none)).toEqual({ name: 'internet' });
  });

  it('an entity tool picks by id, filters by search and refuses an unknown id', () => {
    const host = data.hosts[0].name;
    expect(callTool(data, 'machines', { id: host }).rows.map((x) => x.id)).toEqual([host]);
    expect(callTool(data, 'machines', { search: host.toUpperCase() }).total).toBeGreaterThan(0);
    expect(() => callTool(data, 'machines', { id: 'nope' })).toThrow(/unknown machine nope; known: /);
    expect(callTool(data, 'repositories', {}).total).toBe(0);
    expect(callTool(data, 'repositories', {}, { eco }).total).toBe(eco.repos.length);
    expect(callTool(data, 'documents', {}).total).toBe(0);
    expect(callTool(data, 'documents', {}, { docs }).total).toBe(docs.length);
    expect(r.tables(data, eco).find((t) => t.kind === 'doc').columns.map((c) => c.name)).toEqual(['id', 'title', 'lead', 'page']);
    const empty = { ...data, hosts: [], links: [] };
    expect(TOOLS.find((t) => t.name === 'machines').example(empty, eco)).toEqual({ id: '' });
  });

  it('query falls back to the first example when there is only one', () => {
    const one = { ...data, hosts: [data.hosts[0]], links: [], adrs: [], consensus: [], observability: { ...data.observability, alerts: [] }, positioning: {}, measured: null };
    const ex = r.QUERY_TOOL.example(one, { repos: [] });
    expect(ex.sql).toMatch(/^SELECT/);
  });

  it('gives WebMCP descriptors that answer as MCP does, errors included', async () => {
    const call = async (name, args) => callTool(data, name, args, { eco, SQL });
    const tools = r.webmcpTools(TOOLS, call);
    expect(tools.map((t) => t.name)).toEqual(TOOLS.map((t) => t.name));
    const ok = await tools.find((t) => t.name === 'list_hosts').execute();
    expect(JSON.parse(ok.content[0].text)).toEqual(ok.structuredContent);
    expect(ok.structuredContent.total).toBe(data.hosts.length);
    expect(await tools.find((t) => t.name === 'get_host').execute({ name: 'nope' })).toMatchObject({ isError: true });
    expect(r.answer({ a: 1 }).structuredContent).toEqual({ a: 1 });
  });
});
