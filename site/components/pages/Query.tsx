// Query (query.html): SQL over the public data, in the browser, with no server of ours.
//
// Every entity kind of the route table is a table (src/lib/registry.mjs), published as
// api/entities/<table>.json; the console loads those files into sql.js (SQLite compiled to
// WebAssembly, self-hosted) and runs the reader's query. The tables, their columns and the
// example queries are derived.
import { queryExamples, tables } from '../../src/lib/registry.mjs';
import { pageHref } from '../../src/lib/links.mjs';
import type { Site } from '../../src/data';
import { Sections } from '../sections/Sections';
import { Card, P } from '../ui/Card';
import { Bi } from '../ui/Bi';
import { Console } from './query/Console.client';
import { A } from '../ui/Link';

export function Query({ site }: { site: Site }) {
  const list = tables(site.data, site.eco, site.docs) as { name: string; plural: string; catalogue: string; total: number; columns: { name: string; type: string }[] }[];
  const examples = queryExamples(list);
  const rows = list.map((t) => [
    { code: t.name },
    { link: t.catalogue, text: t.plural },
    String(t.total),
    t.columns.map((c) => `${c.name} ${c.type}`).join(', '),
    { link: `api/entities/${t.name}.json`, text: 'JSON' },
  ]);
  return (
    <>
      <Card title="Ask the data, in your browser">
        <P><Bi
          cs={<>Každý druh entity na tomto webu je tabulka: {list.map((t) => t.name).join(', ')}. Napiš dotaz níže a tvůj prohlížeč na něj odpoví pomocí SQLite přeloženého do WebAssembly (sql.js, servírovaný z tohoto webu, nikdy z CDN). Nic se nikam neposílá: tabulky jsou tytéž statické JSON soubory, které publikuje <A href={pageHref('api')}>API</A>, a AI agent dostane tytéž odpovědi z nástroje <code>query</code> (<A href={pageHref('agents')}>Pro AI agenty</A>).</>}
          en={<>Every kind of entity on this site is a table: {list.map((t) => t.name).join(', ')}. Write a query below and your browser answers it with SQLite compiled to WebAssembly (sql.js, served from this site, never from a CDN). Nothing is sent anywhere: the tables are the same static JSON files the <A href={pageHref('api')}>API</A> publishes, and an AI agent gets the same answers from the <code>query</code> tool (<A href={pageHref('agents')}>For AI agents</A>).</>}
        /></P>
        <P><Bi
          cs={<>Proč SQLite a ne DuckDB: DuckDB-WASM potřebuje WebAssembly modul okolo 30 MB na variantu, proti výrazně méně než 1 MB u SQLite; pro tabulky o desítkách řádků a web, který funguje i offline, odpoví menší engine na tytéž otázky.</>}
          en={<>Why SQLite and not DuckDB: DuckDB-WASM needs a WebAssembly module of about 30 MB per variant, against well under 1 MB for SQLite; for tables of tens of rows, and a site that also works offline, the smaller engine answers the same questions.</>}
        /></P>
      </Card>
      <Console list={list.map((t) => ({ name: t.name, file: `api/entities/${t.name}.json` }))} examples={examples} />
      <Sections specs={[{
        component: 'table', id: 'query-tables', title: `${list.length} tables`, sort: true,
        subtitle: 'One per kind of entity, with its columns and SQLite types; each is a published JSON file.',
        headers: ['Table', 'Catalogue', 'Rows', 'Columns', 'File'], rows, empty: 'No tables.',
      }]} />
    </>
  );
}
