'use client';
// A Flowbite Pro table of inline content, with an optional search box and sortable headers
// (numbers sort numerically). Every row is in the static markup; the client filters and sorts.
// A page's view may wrap it with its own filter: `rowAttrs` puts data-* attributes on each row,
// `keep(i)` hides the rows the view filters out, and `controls` renders the view's parameters.
import { useMemo, useState, type ReactNode } from 'react';
import { plain } from '../../src/lib/routes.mjs';
import { Card } from '../ui/Card';
import { Icon } from '../ui/Icon';
import { Rich, type Inline } from './Rich';

export interface TableSpec {
  id?: string; title?: string; subtitle?: string; headers: string[]; rows: Inline[][];
  empty: string; search?: boolean; sort?: boolean; rowAttrs?: Record<string, string>[];
}

export const tableId = (spec: TableSpec) => spec.id || `t-${String(spec.title).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

function compare(a: string, b: string) {
  const n = Number(a) - Number(b);
  return Number.isNaN(n) ? a.localeCompare(b) : n;
}

export function DataTable({ spec, keep, controls }: { spec: TableSpec; keep?: (i: number) => boolean; controls?: ReactNode }) {
  const id = tableId(spec);
  const texts = useMemo(() => spec.rows.map((r) => r.map((c) => plain(c).trim())), [spec.rows]);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<{ col: number; dir: 'asc' | 'desc' } | null>(null);
  const order = spec.rows.map((_, i) => i);
  if (sort) order.sort((x, y) => (sort.dir === 'asc' ? 1 : -1) * compare(texts[x][sort.col], texts[y][sort.col]));
  const q = query.trim().toLowerCase();
  const hit = (i: number) => (!keep || keep(i)) && texts[i].join(' ').toLowerCase().includes(q);
  const shown = order.filter(hit).length;
  return (
    <Card title={spec.title} subtitle={spec.subtitle}>
      {controls ? <div className="mb-4 flex flex-wrap items-center justify-end gap-3">{controls}</div> : null}
      {spec.search ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <label htmlFor={`${id}-q`} className="sr-only">Search</label>
          <div className="relative w-full sm:w-80">
            <div className="pointer-events-none absolute inset-y-0 start-0 flex items-center ps-3">
              <Icon name="search" className="h-5 w-5 text-gray-500 dark:text-gray-400" />
            </div>
            <input type="search" id={`${id}-q`} data-table-search={id} value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder={`Filter ${spec.rows.length} rows`}
              className="block w-full rounded-lg border border-gray-300 bg-gray-50 p-2.5 ps-10 text-base text-gray-900 focus:border-primary-500 focus:ring-primary-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400" />
          </div>
          <span className="text-sm text-gray-500 dark:text-gray-400" data-table-count={id}>{shown} of {spec.rows.length}</span>
        </div>
      ) : null}
      <div className="overflow-x-auto rounded-lg">
        <table id={id} data-table className="min-w-full divide-y divide-gray-200 dark:divide-gray-600">
          <thead className="bg-gray-50 dark:bg-gray-700">
            <tr>
              {spec.headers.map((h, i) => (
                <th key={h} scope="col" className="p-4 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  {spec.sort ? (
                    <button type="button" data-sort={i} data-dir={sort?.col === i ? sort.dir : undefined} aria-label={`Sort by ${h}`}
                      onClick={() => setSort({ col: i, dir: sort?.col === i && sort.dir === 'asc' ? 'desc' : 'asc' })}
                      className="inline-flex items-center gap-1 uppercase hover:text-gray-900 dark:hover:text-white">
                      {h}<Icon name="sort" className="h-3 w-3" />
                    </button>
                  ) : h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 bg-white dark:divide-gray-700 dark:bg-gray-800">
            {order.map((i) => (
              <tr key={i} {...spec.rowAttrs?.[i]} hidden={!hit(i)} className="hover:bg-gray-100 dark:hover:bg-gray-700">
                {spec.rows[i].map((c, j) => (
                  <td key={j} className={`p-4 text-sm font-normal text-gray-900 dark:text-white ${texts[i][j].length > 48 ? 'min-w-[16rem] max-w-xl' : 'whitespace-nowrap'}`}>
                    <Rich value={c} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
