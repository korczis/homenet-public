'use client';
// The query console: SQL over a table per entity kind, run in this browser by sql.js (SQLite
// compiled to WebAssembly, self-hosted under vendor/sqljs/). The tables are the published API
// files (api/entities/<table>.json), fetched once. The query is in the address (?sql=), so a
// query is a link; it runs when the page opens. The answer shows as a Pro table and, when it
// has a number, as a bar chart whose bars open the entity's page.
import { useEffect, useRef, useState } from 'react';
import { plural } from '../../../src/lib/model.mjs';
import { runQuery } from '../../../src/lib/registry.mjs';
import { DataTable } from '../../sections/DataTable.client';
import { Card } from '../../ui/Card';
import { Frame } from '../../viz/Frame.client';
import { getState, setState } from '../../viz/url-state.client';
import { useEChart } from '../../viz/use-echart.client';
import { loadSql } from '../../webmcp/sql.client';

export interface QueryTable { name: string; file: string }
export interface Example { title: string; sql: string }
type Cell = string | number | null;
type Result = { columns: string[]; rows: Cell[][]; total: number; truncated: boolean };

let tables: Promise<unknown[]> | null = null;
const loadTables = (list: QueryTable[]) => {
  tables ??= Promise.all(list.map(async (t) => (await fetch(t.file)).json()));
  return tables;
};

// A missing value (SQL NULL), as the table and the chart show it: never an empty label.
export const NONE = '(none)';
const label = (v: Cell) => (v === null ? NONE : String(v));

// The bars of a result: one per row, labelled by its first text column, sized by its first
// number column; a row with a page opens it.
export function bars(r: Result) {
  const num = r.columns.findIndex((_, i) => r.rows.length > 0 && r.rows.every((row) => typeof row[i] === 'number'));
  if (num < 0) return null;
  const text = r.columns.findIndex((_, i) => i !== num && r.rows.some((row) => typeof row[i] === 'string'));
  const page = r.columns.indexOf('page');
  return {
    label: r.columns[num],
    items: r.rows.slice(0, 50).map((row, i) => ({ name: text < 0 ? `row ${i + 1}` : label(row[text]), value: row[num] as number, href: page < 0 ? undefined : row[page] })),
  };
}

function Chart({ data }: { data: NonNullable<ReturnType<typeof bars>> }) {
  const box = useRef<HTMLDivElement>(null);
  useEChart(box, (t) => ({
    grid: { left: 140, right: 24, top: 16, bottom: 32 },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    xAxis: { type: 'value', name: data.label, axisLabel: { color: t.muted }, splitLine: { lineStyle: { color: t.grid } } },
    yAxis: { type: 'category', inverse: true, data: data.items.map((d) => d.name), axisLabel: { color: t.muted } },
    series: [{ type: 'bar', name: data.label, cursor: 'pointer', itemStyle: { color: t.palette[0] }, data: data.items.map((d) => ({ value: d.value, href: d.href })) }],
  }), [data]);
  return (
    <Frame id="query-chart" title={`${data.label}, per row`} label={`Bar chart of ${data.label} for ${data.items.length} rows`} height="h-96" boxRef={box}>
      <ul className="sr-only">{data.items.map((d, i) => <li key={i}>{d.name}: {d.value}</li>)}</ul>
    </Frame>
  );
}

const cell = (column: string, v: Cell) => (column === 'page' && typeof v === 'string' ? { link: v, text: v } : label(v));

export function Console({ list, examples }: { list: QueryTable[]; examples: Example[] }) {
  const defaults = { sql: (examples[1] || examples[0]).sql };
  const [sql, setSql] = useState(defaults.sql);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (text: string) => {
    setBusy(true);
    setState({ sql: text }, defaults);
    try {
      const [SQL, loaded] = await Promise.all([loadSql(), loadTables(list)]);
      setResult(runQuery(SQL, loaded, text));
      setError('');
    } catch (e) {
      setResult(null);
      setError((e as Error).message);
    }
    setBusy(false);
  };
  useEffect(() => {
    const first = getState(defaults).sql;
    setSql(first);
    run(first);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const pick = (text: string) => { setSql(text); run(text); };
  const chart = result ? bars(result) : null;
  return (
    <>
      <Card title="SQL" subtitle="SQLite syntax. Quote a column named like a keyword: &quot;from&quot;, &quot;to&quot;, &quot;group&quot;. Ctrl + Enter runs it.">
        <label htmlFor="sql" className="sr-only">SQL query</label>
        <textarea id="sql" rows={5} value={sql} spellCheck={false} onChange={(e) => setSql(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) run(sql); }}
          className="mb-4 block w-full rounded-lg border border-gray-300 bg-gray-50 p-2.5 font-mono text-sm text-gray-900 focus:border-primary-500 focus:ring-primary-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white" />
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <button type="button" id="sql-run" onClick={() => run(sql)} disabled={busy}
            className="rounded-lg bg-primary-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-primary-800 focus:ring-4 focus:ring-primary-300 disabled:opacity-60 dark:bg-primary-600 dark:hover:bg-primary-700 dark:focus:ring-primary-800">
            Run
          </button>
          <span className="text-sm text-gray-500 dark:text-gray-400" data-sql-status>
            {busy ? 'Running…' : result ? `${plural(result.total, 'row')}${result.truncated ? ', the first 1000 shown' : ''}` : ''}
          </span>
        </div>
        <h4 className="mb-2 text-sm font-semibold text-gray-900 dark:text-white">Examples, derived from the tables</h4>
        <div className="flex flex-wrap gap-2">
          {examples.map((x) => (
            <button key={x.sql} type="button" data-example={x.sql} onClick={() => pick(x.sql)}
              className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-900 hover:bg-gray-100 hover:text-primary-700 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-white">
              {x.title}
            </button>
          ))}
        </div>
      </Card>
      {error ? <div id="sql-error" role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-800 dark:bg-gray-800 dark:text-red-400">{error}</div> : null}
      {result ? (
        <DataTable spec={{
          id: 'query-result', title: 'Result', search: true, sort: true, empty: 'No rows.',
          headers: result.columns.map((c, i) => (result.columns.indexOf(c) === i ? c : `${c} (${i + 1})`)),
          rows: result.rows.map((row) => row.map((v, i) => cell(result.columns[i], v))),
        }} />
      ) : null}
      {chart ? <Chart data={chart} /> : result ? <p className="text-sm text-gray-500 dark:text-gray-400" data-no-chart>No column of this answer is all numbers, so there is nothing to chart.</p> : null}
    </>
  );
}
