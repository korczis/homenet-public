'use client';
// A Flowbite Pro table of inline content, with an optional search box and sortable headers
// (numbers sort numerically). Every row is in the static markup; the client filters and sorts.
// A page's view may wrap it with its own filter: `rowAttrs` puts data-* attributes on each row,
// `keep(i)` hides the rows the view filters out, and `controls` renders the view's parameters.
import { useMemo, useState, type ReactNode } from 'react';
import { plain } from '../../src/lib/routes.mjs';
import { Card } from '../ui/Card';
import { Icon } from '../ui/Icon';
import { Table, Td, Tr } from '../ui/Table';
import { Rich, type Inline } from './Rich';
import { Bi, bit, type Bilingual } from '../ui/Bi';

export interface TableSpec {
  id?: string; title?: string; titleHref?: string; subtitle?: string | Bilingual; headers: string[]; rows: Inline[][];
  empty: string; search?: boolean; sort?: boolean; rowAttrs?: Record<string, string>[];
}

const isBil = (x: unknown): x is Bilingual => !!x && typeof x === 'object' && 'cs' in x && 'en' in x;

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
    <Card title={spec.title} href={spec.titleHref} subtitle={isBil(spec.subtitle) ? <Bi cs={spec.subtitle.cs} en={spec.subtitle.en} /> : spec.subtitle}>
      {controls ? <div className="mb-4 flex flex-wrap items-center justify-end gap-3">{controls}</div> : null}
      {spec.search ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <label htmlFor={`${id}-q`} className="sr-only">{bit('Hledat', 'Search')}</label>
          <div className="relative w-full sm:w-80">
            <div className="pointer-events-none absolute inset-y-0 start-0 flex items-center ps-3">
              <Icon name="search" className="h-5 w-5 text-gray-500 dark:text-gray-400" />
            </div>
            <input type="search" id={`${id}-q`} data-table-search={id} value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder={`Filtrovat ${spec.rows.length} / Filter ${spec.rows.length}`}
              className="block w-full rounded-lg border border-gray-300 bg-gray-50 p-2.5 ps-10 text-base text-gray-900 focus:border-primary-500 focus:ring-primary-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400" />
          </div>
          <span className="text-sm text-gray-500 dark:text-gray-400" data-table-count={id}
            aria-label={`${shown} z ${spec.rows.length} / ${shown} of ${spec.rows.length}`}>{shown} / {spec.rows.length}</span>
        </div>
      ) : null}
      <Table id={id} data-table head={spec.headers.map((h, i) => (spec.sort ? (
        <button type="button" data-sort={i} data-dir={sort?.col === i ? sort.dir : undefined} aria-label={`Seřadit podle ${h} / Sort by ${h}`}
          onClick={() => setSort({ col: i, dir: sort?.col === i && sort.dir === 'asc' ? 'desc' : 'asc' })}
          className="inline-flex items-center gap-1 uppercase hover:text-gray-900 dark:hover:text-white">
          {h}<Icon name="sort" className="h-3 w-3" />
        </button>
      ) : h))}>
        {order.map((i) => (
          <Tr key={i} {...spec.rowAttrs?.[i]} hidden={!hit(i)} hover>
            {spec.rows[i].map((c, j) => <Td key={j} wide={texts[i][j].length > 48}><Rich value={c} /></Td>)}
          </Tr>
        ))}
      </Table>
    </Card>
  );
}
