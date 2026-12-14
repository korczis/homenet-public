// Query (query.html): SQL over the public data, in the browser, with no server of ours.
//
// Every entity kind of the route table is a table (src/lib/registry.mjs), published as
// api/entities/<table>.json; the console loads those files into sql.js (SQLite compiled to
// WebAssembly, self-hosted) and runs the reader's query. The tables, their columns and the
// example queries are derived.
import { queryExamples, tables } from '../../src/lib/registry.mjs';
import { pageHref } from '../../src/lib/links.mjs';
import type { Site } from '../../src/data';
import { LINK } from '../sections/Rich';
import { Sections } from '../sections/Sections';
import { Card, P } from '../ui/Card';
import { Console } from './query/Console.client';

export function Query({ site }: { site: Site }) {
  const list = tables(site.data, site.eco) as { name: string; plural: string; catalogue: string; total: number; columns: { name: string; type: string }[] }[];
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
        <P>Every kind of entity on this site is a table: {list.map((t) => t.name).join(', ')}. Write a query below and your browser answers it with SQLite compiled to WebAssembly (sql.js, served from this site, never from a CDN). Nothing is sent anywhere: the tables are the same static JSON files the <a className={LINK} href={pageHref('api')}>API</a> publishes, and an AI agent gets the same answers from the <code>query</code> tool (<a className={LINK} href={pageHref('agents')}>For AI agents</a>).</P>
        <P>Why SQLite and not DuckDB: DuckDB-WASM needs a WebAssembly module of about 30 MB per variant, against well under 1 MB for SQLite; for tables of tens of rows, and a site that also works offline, the smaller engine answers the same questions.</P>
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
