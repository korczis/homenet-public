import { describe, expect, it, vi } from 'vitest';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import * as s from '../../mcp/server.mjs';
import { TOOLS } from '../../src/lib/api.mjs';

const SERVER = fileURLToPath(new URL('../../mcp/server.mjs', import.meta.url));
const data = JSON.parse(readFileSync(s.DEFAULT_DATA, 'utf8'));
const [h0, h1] = data.hosts.map((h) => h.name);

function measuredFile() {
  const leg = { rtt_ms: { min: 1, avg: 2, max: 3 }, loss: 0, hops: [{ name: h1, rtt_ms: 2 }] };
  const measured = {
    vantage: h0,
    measured_at: '2026-12-14T00:00:00Z',
    tools: ['ping'],
    hosts: [{ name: h1, up: true, lan: leg, tailnet: null, services: [] }],
    internet: { hops: [{ name: 'internet', rtt_ms: 9 }] },
  };
  const file = join(mkdtempSync(join(tmpdir(), 'mcp-')), 'homenet.json');
  writeFileSync(file, JSON.stringify({ ...data, measured }));
  return file;
}

async function connected(server) {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'test', version: '0' });
  await Promise.all([client.connect(clientSide), server.connect(serverSide)]);
  return client;
}

describe('mcp data', () => {
  it('reads this checkout, a path, or a URL', async () => {
    expect((await s.loadData({})).hosts.length).toBe(data.hosts.length);
    const file = measuredFile();
    expect((await s.loadData({ HOMENET_DATA: file })).measured.vantage).toBe(h0);
    const fetchOk = vi.fn(async () => ({ ok: true, json: async () => data }));
    expect((await s.loadData({ HOMENET_DATA_URL: s.PUBLISHED_DATA }, fetchOk)).schema).toBe(data.schema);
    expect(fetchOk).toHaveBeenCalledWith(s.PUBLISHED_DATA);
    const fetch404 = async () => ({ ok: false, status: 404 });
    await expect(s.loadData({ HOMENET_DATA_URL: 'https://x.test/d.json' }, fetch404))
      .rejects.toThrow('https://x.test/d.json: HTTP 404');
    const wrong = join(mkdtempSync(join(tmpdir(), 'mcp-')), 'x.json');
    writeFileSync(wrong, '{"schema":"other"}');
    await expect(s.loadData({ HOMENET_DATA: wrong })).rejects.toThrow(/expected schema/);
  });

  it('answers a tool call as text and structured content, or as a tool error', () => {
    const ok = s.respond(data, 'get_host', { name: h0 });
    expect(JSON.parse(ok.content[0].text)).toEqual(ok.structuredContent);
    expect(ok.isError).toBeUndefined();
    expect(s.respond(data, 'get_host', { name: 'nope' })).toMatchObject({ isError: true });
  });
});

describe('mcp server', () => {
  it('lists the tools and calls them, loading the data once', async () => {
    const load = vi.fn(async () => s.loadData({ HOMENET_DATA: measuredFile() }));
    const client = await connected(s.createServer(load));
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name)).toEqual(TOOLS.map((t) => t.name));
    const path = await client.callTool({ name: 'shortest_path', arguments: { from: h0, to: 'internet' } });
    expect(path.structuredContent.path.at(-1)).toBe('internet');
    const hops = await client.callTool({ name: 'measured_hops', arguments: { name: h1 } });
    expect(hops.structuredContent.lan[0].name).toBe(h1);
    const bad = await client.callTool({ name: 'dns_answer', arguments: { client: 'nope', target: h0 } });
    expect(bad.isError).toBe(true);
    expect(bad.content[0].text).toBe('unknown host nope');
    expect(load).toHaveBeenCalledTimes(1);
    await client.close();
  });

  it('starts on a given transport with the default data', async () => {
    const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: 'test', version: '0' });
    await Promise.all([client.connect(clientSide), s.main(serverSide)]);
    const r = await client.callTool({ name: 'list_hosts', arguments: {} });
    expect(r.structuredContent.total).toBe(data.hosts.length);
    expect(client.getServerVersion().name).toBe('homenet');
    await client.close();
  });

  it('speaks MCP over stdio: initialize, tools/list, tools/call', async () => {
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [SERVER],
      env: { ...process.env, HOMENET_DATA: measuredFile() },
      stderr: 'pipe',
    });
    const client = new Client({ name: 'stdio-test', version: '0' });
    await client.connect(transport);
    expect(client.getServerCapabilities().tools).toBeDefined();
    const { tools } = await client.listTools();
    expect(tools).toHaveLength(TOOLS.length);
    const r = await client.callTool({ name: 'get_host', arguments: { name: h1 } });
    expect(r.structuredContent.measured.up).toBe(true);
    await client.close();
  });
});
