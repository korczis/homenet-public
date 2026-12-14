// For AI agents (agents.html): the four ways an agent reads homenet (WebMCP in the page,
// llms.txt, the JSON API with OpenAPI, the stdio MCP server), the tools listed from the one
// registry they all share (TOOLS in src/lib/registry.mjs), and a
// harness that calls each tool in the browser. Rule project.webmcp-every-entity.
import { MCP_COMMAND, TOOLS } from '../../src/lib/api.mjs';
import { pageHref } from '../../src/lib/links.mjs';
import type { Site } from '../../src/data';
import { LINK } from '../sections/Rich';
import { Sections } from '../sections/Sections';
import { Card, Grid, P } from '../ui/Card';
import { Harness } from './agents/Harness.client';

type Tool = {
  name: string; description: string; kind?: string;
  inputSchema: { properties: Record<string, unknown>; required: string[] };
  example: (data: unknown, eco: unknown) => Record<string, unknown>;
};

const Code = ({ children }: { children: string }) => (
  <code className="block overflow-x-auto whitespace-nowrap rounded-lg bg-gray-100 p-3 text-sm dark:bg-gray-700">{children}</code>
);

export function Agents({ site }: { site: Site }) {
  const { data, eco } = site;
  const tools = TOOLS as Tool[];
  const rows = tools.map((t) => [
    { code: t.name },
    t.description,
    Object.keys(t.inputSchema.properties).map((k) => `${k}${t.inputSchema.required.includes(k) ? '' : '?'}`).join(', ') || '—',
    t.kind ? { link: `api/entities/${t.name}.json`, text: `api/entities/${t.name}.json` } : '—',
  ]);
  const harness = tools.map((t) => ({ name: t.name, description: t.description, example: JSON.stringify(t.example(data, eco), null, 2) }));
  return (
    <>
      <Card title="Four doors, one registry">
        <P>An AI agent can read homenet in four ways, and every one of them lists the same {tools.length} tools, generated from one registry in the source (<code>site/src/lib/registry.mjs</code> and <code>site/src/lib/api.mjs</code>): one tool per kind of entity, plus <code>query</code> (SQL), <code>shortest_path</code>, <code>what_if</code> and the rest. None of them needs a server of ours: the browser runs the tools itself, and the files are static.</P>
      </Card>
      <Grid cols="md:grid-cols-2">
        <Card title="WebMCP, in this page" id="door-webmcp">
          <P>Where the browser offers <code>navigator.modelContext</code> (the WebMCP proposal), every page of this site registers the tools with it, so an agent working in the browser calls them directly. They run here, over the published data; <code>query</code> runs SQLite compiled to WebAssembly. Where the browser lacks it, nothing is loaded, and the harness below runs the same tools.</P>
        </Card>
        <Card title="llms.txt" id="door-llms">
          <P>A short, plain description of the site for a language model: what homenet is, every page, every API file and every tool.</P>
          <a className={LINK} href="llms.txt">llms.txt</a>
        </Card>
        <Card title="The JSON API, with OpenAPI" id="door-api">
          <P>Static JSON files, each checked against an OpenAPI 3.1 document before it is published. Every entity kind has its file under <code>api/entities/</code>, the exact answer of its tool called without arguments.</P>
          <a className={LINK} href="api/openapi.json">api/openapi.json</a> · <a className={LINK} href={pageHref('api')}>API &amp; MCP</a>
        </Card>
        <Card title="The stdio MCP server" id="door-mcp">
          <P>For an agent on your own machine: the same tools over the Model Context Protocol, from the source repository.</P>
          <Code>{MCP_COMMAND}</Code>
        </Card>
      </Grid>
      <Sections specs={[{
        component: 'table', id: 'agent-tools', title: `${tools.length} tools, generated`, search: true, sort: true,
        subtitle: 'The same list in WebMCP, in the stdio MCP server and in llms.txt; a tool with an API file answers it without arguments.',
        headers: ['Tool', 'What it answers', 'Arguments (? optional)', 'API file'], rows, empty: 'None.',
      }]} />
      <Harness tools={harness} />
    </>
  );
}
