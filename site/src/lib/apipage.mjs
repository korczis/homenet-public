// The "API & MCP" page: every endpoint, every MCP tool and the llms.txt, derived from the same
// tables the files and the server are generated from (src/lib/api.mjs).
import { paths, TOOLS, MCP_COMMAND } from './api.mjs';
import { esc, card } from './html.mjs';
import { dataTable } from './components.mjs';

export function apiPage(data) {
  const endpoints = paths(data).map(([path, component, summary]) => {
    const example = path.replace('{name}', data.hosts[0].name).replace(/^\//, '');
    return [`<a class="font-mono text-primary-700 hover:underline dark:text-primary-500" href="${example}" data-endpoint>${esc(path)}</a>`, `<code>${esc(component)}</code>`, esc(summary)];
  });
  const tools = TOOLS.map((t) => [`<code data-tool>${esc(t.name)}</code>`, esc(t.description), Object.keys(t.inputSchema.properties || {}).map((k) => `<code>${esc(k)}</code>`).join(', ') || '—']);
  return [
    card(`<p class="mb-4 text-base text-gray-500 dark:text-gray-400">Everything this site shows is also served for programs and AI agents: static JSON files described by an <a class="text-primary-700 hover:underline dark:text-primary-500" href="api/openapi.json">OpenAPI 3.1 document</a>, an <a class="text-primary-700 hover:underline dark:text-primary-500" href="llms.txt">llms.txt</a> that tells a language model what is here, and a stdio MCP server that answers the same questions and computes routes and DNS answers on request. Every file is checked against its schema before it is published.</p>
<div class="flex flex-wrap gap-2 items-center"><code id="mcp-cmd" class="block flex-1 p-3 text-sm rounded-lg bg-gray-100 dark:bg-gray-700 overflow-x-auto whitespace-nowrap">${esc(MCP_COMMAND)}</code></div>`, { title: 'For programs and AI agents' }),
    dataTable({ title: `${endpoints.length} endpoints`, id: 'api-endpoints', search: true, sort: true, headers: ['Path', 'Schema', 'What it returns'], rows: endpoints, empty: 'None.' }),
    dataTable({ title: `${tools.length} MCP tools`, id: 'mcp-tools', sort: true, headers: ['Tool', 'What it answers', 'Arguments'], rows: tools, empty: 'None.' }),
  ].join('\n');
}
