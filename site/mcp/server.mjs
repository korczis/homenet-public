#!/usr/bin/env node
// A stdio MCP server over homenet's public data: the tools of src/lib/registry.mjs (TOOLS), the
// same pure views that write the site's static JSON API.
//
// TOOLS also gives the browser's WebMCP tools (one per entity kind, `query` and `what_if` are
// derived there too); `query` runs SQL in sql.js, SQLite compiled to WebAssembly.
//
//   node site/mcp/server.mjs                     reads public/homenet.json of this checkout
//   HOMENET_DATA=path node site/mcp/server.mjs   reads another file of schema homenet.public/v1
//   HOMENET_DATA_URL=url node site/mcp/server.mjs  fetches it (e.g. the published data/homenet.json)
//   HOMENET_ECOSYSTEM=path                       the related repositories (default: this checkout's)
//   HOMENET_DOCS=path                            the documents' index (a data/docs.json; default:
//                                                the documents of this checkout's public tree)
//
// Register it with Claude Code: claude mcp add homenet -- node site/mcp/server.mjs
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import initSqlJs from 'sql.js';
import { TOOLS, callTool } from '../src/lib/api.mjs';
import { assertSchema } from '../src/lib/model.mjs';
import { PUBLISHED_DATA } from '../src/lib/deploy.mjs';
import { readDocs } from '../src/lib/docs-source.mjs';
import { docIndex } from '../src/lib/routes.mjs';

export const DEFAULT_DATA = fileURLToPath(new URL('../../public/homenet.json', import.meta.url));
export const DEFAULT_ECOSYSTEM = fileURLToPath(new URL('../../public/ecosystem.json', import.meta.url));
export const DEFAULT_ROOT = fileURLToPath(new URL('../..', import.meta.url));
export { PUBLISHED_DATA };
const PKG = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

// The data, from HOMENET_DATA_URL (fetched), HOMENET_DATA (a path) or this checkout.
export async function loadData(env = process.env, fetchImpl = fetch) {
  if (env.HOMENET_DATA_URL) {
    const res = await fetchImpl(env.HOMENET_DATA_URL);
    if (!res.ok) throw new Error(`${env.HOMENET_DATA_URL}: HTTP ${res.status}`);
    return assertSchema(await res.json());
  }
  const file = resolve(env.HOMENET_DATA || DEFAULT_DATA);
  return assertSchema(JSON.parse(readFileSync(file, 'utf8')));
}

// What the tools need besides the data: the related repositories (absent: none), the documents'
// index and the SQL engine for `query`.
export async function loadContext(env = process.env) {
  const file = resolve(env.HOMENET_ECOSYSTEM || DEFAULT_ECOSYSTEM);
  const eco = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { repos: [] };
  const docs = env.HOMENET_DOCS ? JSON.parse(readFileSync(resolve(env.HOMENET_DOCS), 'utf8')) : docIndex(readDocs(DEFAULT_ROOT));
  return { eco, docs, SQL: await initSqlJs() };
}

// A tool's answer as MCP content; a refused call is a tool error the model can read.
export function respond(data, name, args, ctx = {}) {
  try {
    const result = callTool(data, name, args, ctx);
    return {
      content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
      structuredContent: result,
    };
  } catch (e) {
    return { content: [{ type: 'text', text: e.message }], isError: true };
  }
}

// The server; `load` gives the data and `context` the rest, each read once on the first call.
export function createServer(load = () => loadData(), context = () => loadContext()) {
  let data = null;
  let ctx = null;
  const server = new Server(
    { name: 'homenet', version: PKG.version },
    { capabilities: { tools: {} } },
  );
  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: TOOLS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })),
  }));
  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    data ??= await load();
    ctx ??= await context();
    return respond(data, req.params.name, req.params.arguments, ctx);
  });
  return server;
}

export async function main(transport = new StdioServerTransport(), load = undefined) {
  const server = createServer(load);
  await server.connect(transport);
  return server;
}

/* c8 ignore next 3 -- CLI entry; main() is what the tests run, and one test spawns this file */
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
