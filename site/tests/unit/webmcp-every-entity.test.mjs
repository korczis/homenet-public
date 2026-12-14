// Rule project.webmcp-every-entity: every entity kind of the route table has a tool, and the
// tools the browser registers with WebMCP, the tools of the stdio MCP server and the entity
// files of the JSON API are one list, generated from one registry (TOOLS in
// src/lib/registry.mjs). Each tool's API file is its answer without arguments.
import { describe, expect, it } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { TOOLS, apiFiles, callTool } from '../../src/lib/api.mjs';
import { entityTools, toolName } from '../../src/lib/registry.mjs';
import { KINDS, docIndex } from '../../src/lib/routes.mjs';
import { readData, rootOf } from '../../src/lib/source.mjs';
import { readDocs } from '../../src/lib/docs-source.mjs';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createServer, loadContext, loadData, respond } from '../../mcp/server.mjs';
import { descriptors } from '../../components/webmcp/runtime.client.ts';

const { data, eco } = readData();
const built = { schema: data.schema, commit: 'c0ffee' };
const docs = docIndex(readDocs(rootOf()));

async function mcpClient() {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'rule', version: '0' });
  await Promise.all([client.connect(clientSide), createServer(() => loadData({})).connect(serverSide)]);
  return client;
}

describe('project.webmcp-every-entity', () => {
  it('every entity kind has a tool, besides query, shortest_path and what_if', () => {
    const names = TOOLS.map((t) => t.name);
    expect(new Set(names).size).toBe(names.length);
    for (const k of KINDS) expect(names, k.kind).toContain(toolName(k));
    for (const n of ['query', 'shortest_path', 'what_if']) expect(names).toContain(n);
  });

  it('WebMCP, the stdio MCP server and the API list the same tools', async () => {
    const registry = TOOLS.map((t) => t.name);
    expect(descriptors().map((d) => d.name)).toEqual(registry);
    const client = await mcpClient();
    expect((await client.listTools()).tools.map((t) => t.name)).toEqual(registry);
    const files = apiFiles(data, eco, built, { docs });
    const api = Object.keys(files).filter((f) => f.startsWith('api/entities/')).map((f) => f.slice(13, -5));
    expect(api).toEqual(KINDS.map(toolName));
    expect(api).toEqual(entityTools().map((t) => t.name));
    expect(files['api/openapi.json'].paths['/api/entities/{kind}.json'].get.parameters[0].schema.enum).toEqual(api);
    for (const n of registry) expect(files['llms.txt']).toContain(`- ${n}(`);
    for (const n of api) {
      const answer = await client.callTool({ name: n, arguments: {} });
      expect(answer.structuredContent, n).toEqual(files[`api/entities/${n}.json`]);
      expect(callTool(data, n, {}, { eco, docs })).toEqual(files[`api/entities/${n}.json`]);
    }
    const sql = await client.callTool({ name: 'query', arguments: { sql: 'SELECT COUNT(*) AS n FROM repositories' } });
    expect(sql.structuredContent.rows).toEqual([[eco.repos.length]]);
    await client.close();
  });

  it('the MCP server runs without an ecosystem file, and without an engine says so', async () => {
    const ctx = await loadContext({ HOMENET_ECOSYSTEM: '/nonexistent/ecosystem.json' });
    expect(ctx.eco).toEqual({ repos: [] });
    expect(ctx.docs).toEqual(docs);
    const index = join(mkdtempSync(join(tmpdir(), 'docs-')), 'docs.json');
    writeFileSync(index, JSON.stringify(docs.slice(0, 1)));
    expect(respond(data, 'documents', {}, await loadContext({ HOMENET_DOCS: index })).structuredContent.total).toBe(1);
    expect(respond(data, 'repositories', {}, ctx).structuredContent.total).toBe(0);
    expect(respond(data, 'query', { sql: 'SELECT 1' })).toMatchObject({ isError: true });
  });
});
