#!/usr/bin/env node
// A stdio MCP server over homenet's public data: the tools of src/lib/api.mjs (TOOLS), the same
// pure functions that write the site's static JSON API.
//
//   node site/mcp/server.mjs                     reads public/homenet.json of this checkout
//   HOMENET_DATA=path node site/mcp/server.mjs   reads another file of schema homenet.public/v1
//   HOMENET_DATA_URL=url node site/mcp/server.mjs  fetches it (e.g. the published data/homenet.json)
//
// Register it with Claude Code: claude mcp add homenet -- node site/mcp/server.mjs
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { TOOLS, callTool } from '../src/lib/api.mjs';
import { assertSchema } from '../src/lib/model.mjs';

export const DEFAULT_DATA = fileURLToPath(new URL('../../public/homenet.json', import.meta.url));
export const PUBLISHED_DATA = 'https://korczis.github.io/homenet-public/data/homenet.json';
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

// A tool's answer as MCP content; a refused call is a tool error the model can read.
export function respond(data, name, args) {
  try {
    const result = callTool(data, name, args);
    return {
      content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
      structuredContent: result,
    };
  } catch (e) {
    return { content: [{ type: 'text', text: e.message }], isError: true };
  }
}

// The server; `load` gives the data, read once on the first call.
export function createServer(load = () => loadData()) {
  let data = null;
  const server = new Server(
    { name: 'homenet', version: PKG.version },
    { capabilities: { tools: {} } },
  );
  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: TOOLS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })),
  }));
  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    data ??= await load();
    return respond(data, req.params.name, req.params.arguments);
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
