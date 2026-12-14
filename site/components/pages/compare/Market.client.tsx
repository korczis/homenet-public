'use client';
// The market, tool by tool: the tools per category (bars) and the table they filter. A bar, the
// category select or ?category= keeps the tools of one category; the same bar again, or "all",
// clears it. Every tool is in the table's static markup.
import { useEffect, useRef, useState } from 'react';
import { DataTable, type TableSpec } from '../../sections/DataTable.client';
import { Select } from '../../viz/Controls';
import { Frame } from '../../viz/Frame.client';
import { getState, setState } from '../../viz/url-state.client';
import { useEChart } from '../../viz/use-echart.client';
import { marketOption, type Category } from './charts';

const DEFAULTS = { category: '' };

export function Market({ categories, table }: { categories: Category[]; table: TableSpec }) {
  const [category, setCategory] = useState('');
  const choose = (v: string) => { setCategory(v); setState({ category: v }, DEFAULTS); };
  useEffect(() => {
    const c = getState(DEFAULTS).category;
    setCategory(categories.some((k) => k.key === c) ? c : '');
  }, [categories]);
  const box = useRef<HTMLDivElement>(null);
  useEChart(box, (t) => marketOption(categories, category, t), [categories, category], (d) => {
    const c = String(d.category);
    setCategory((now) => {
      const next = now === c ? '' : c;
      setState({ category: next }, DEFAULTS);
      return next;
    });
  });
  const tools = categories.reduce((n, k) => n + k.value, 0);
  return (
    <>
      <Frame id="chart-market" title="Tools that solve parts of the same problem" label={`Bar chart of ${tools} tools by category; a bar filters the table`} height="h-72" boxRef={box}
        controls={<Select id="category" label="Category" value={category} options={[['', 'all'], ...categories.map((k) => k.key)]} onChange={choose} />}>
        <ul className="sr-only">{categories.map((k) => <li key={k.key}>{k.key}: {k.tools.join(', ')}</li>)}</ul>
      </Frame>
      <DataTable spec={table} keep={(i) => !category || table.rowAttrs![i]['data-category'] === category} />
    </>
  );
}
