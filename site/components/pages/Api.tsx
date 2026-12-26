// API & MCP (api.html): every endpoint, every MCP tool and the llms.txt, derived from the same
// tables the files and the server are generated from (src/lib/api.mjs), and a try-it that
// fetches any endpoint's file from this site.
import { paths, TOOLS, MCP_COMMAND } from '../../src/lib/api.mjs';
import { entityTools } from '../../src/lib/registry.mjs';
import { pageHref } from '../../src/lib/links.mjs';
import type { Site } from '../../src/data';
import { Sections } from '../sections/Sections';
import { Card, P } from '../ui/Card';
import { Bi } from '../ui/Bi';
import { TryIt } from './api/TryIt.client';
import { A } from '../ui/Link';

type Tool = { name: string; description: string; inputSchema: { properties: Record<string, unknown> } };

export function Api({ site }: { site: Site }) {
  const { data } = site;
  const example = (path: string) => path.replace('{name}', data.hosts[0].name).replace('{kind}', entityTools()[0].name).replace(/^\//, '');
  const endpoints = (paths(data) as [string, string, string][]).map(([path, component, summary]) => {
    return [{ link: example(path), text: path }, { code: component }, summary];
  });
  const tools = (TOOLS as Tool[]).map((t) => {
    const args = Object.keys(t.inputSchema.properties).map((k) => ({ code: k }));
    return [{ code: t.name }, t.description, args.length ? args.flatMap((a, i) => (i ? [', ', a] : [a])) : '—'];
  });
  return (
    <>
      <Card title="For programs and AI agents">
        <P><Bi
          cs={<>Vše, co tato stránka ukazuje, se servíruje i pro programy a AI agenty: statické JSON soubory popsané <A href="api/openapi.json">dokumentem OpenAPI 3.1</A>, soubor <A href="llms.txt">llms.txt</A>, který jazykovému modelu řekne, co tu je, a stdio MCP server, který odpovídá na tytéž otázky a na vyžádání počítá cesty a DNS odpovědi. Každý soubor se před publikací ověří proti svému schématu. Agenti v prohlížeči dostanou tytéž nástroje přes WebMCP (<A href={pageHref('agents')}>Pro AI agenty</A>) a SQL nad každou tabulkou běží na stránce <A href={pageHref('query')}>Dotaz</A>.</>}
          en={<>Everything this site shows is also served for programs and AI agents: static JSON files described by an <A href="api/openapi.json">OpenAPI 3.1 document</A>, an <A href="llms.txt">llms.txt</A> that tells a language model what is here, and a stdio MCP server that answers the same questions and computes routes and DNS answers on request. Every file is checked against its schema before it is published. Agents in the browser get the same tools through WebMCP (<A href={pageHref('agents')}>For AI agents</A>), and SQL over every table runs on the <A href={pageHref('query')}>Query</A> page.</>}
        /></P>
        <code id="mcp-cmd" className="block overflow-x-auto whitespace-nowrap rounded-lg bg-gray-100 p-3 text-sm dark:bg-gray-700">{MCP_COMMAND}</code>
      </Card>
      <TryIt endpoints={(paths(data) as [string][]).map(([path]) => ({ path, file: example(path) }))} />
      <Sections specs={[
        { component: 'table', title: `${endpoints.length} endpoints`, id: 'api-endpoints', search: true, sort: true, headers: ['Path', 'Schema', 'What it returns'], rows: endpoints, empty: 'None.' },
        { component: 'table', title: `${tools.length} MCP tools`, id: 'mcp-tools', sort: true, headers: ['Tool', 'What it answers', 'Arguments'], rows: tools, empty: 'None.' },
      ]} />
    </>
  );
}
