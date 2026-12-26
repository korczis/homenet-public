// The data-driven sections an entity page (and the catalogues, the Measured and the API pages)
// is composed of: a list of specs from src/lib/routes.mjs rendered in order. Facts, stats, badges
// and actions are server components with every fact in the static markup; tables, the ego graph,
// hop charts and bars are client components, server-rendered with the same facts first.
import { Fragment, type ReactNode } from 'react';
import { Card, Grid } from '../ui/Card';
import { Stat } from '../ui/Stat';
import { Bars } from './Bars.client';
import { DataTable, type TableSpec } from './DataTable.client';
import { Hops } from './Hops.client';
import { Rich, type Inline } from './Rich';
import { ButtonLink } from '../ui/Button';
import { A } from '../ui/Link';
import { Ego, Relations } from './Relations';
import { Bi, type Bilingual } from '../ui/Bi';

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Spec = { component: string; title?: string; [key: string]: any };

// A prose value that may be plain (a string or Rich inline) or bilingual {cs,en}. `L` renders it:
// a bilingual value becomes a Czech span with the English stacked under it (the Bi convention), a
// plain value renders unchanged. `key` turns a value into a stable string for React keys / data-*.
type Lingual = Inline | Bilingual;
const isBil = (x: any): x is Bilingual => !!x && typeof x === 'object' && !Array.isArray(x) && 'cs' in x && 'en' in x;
const L = (x: Lingual): ReactNode => (isBil(x) ? <Bi cs={x.cs} en={x.en} /> : <Rich value={x as Inline} />);
const keyOf = (x: Lingual): string => (isBil(x) ? String(x.en) : typeof x === 'string' ? x : JSON.stringify(x));

const Empty = ({ text }: { text: Lingual }) => <p className="text-sm text-gray-500 dark:text-gray-400" data-empty>{L(text)}</p>;

export function Facts({ title, rows }: { title: ReactNode; rows: [Lingual, Inline, string?][] }) {
  return (
    <Card title={title}>
      <dl className="divide-y divide-gray-200 dark:divide-gray-700">
        {rows.map(([k, v, href]) => (
          <div key={keyOf(k)} className="py-3 sm:grid sm:grid-cols-3 sm:gap-4">
            <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">{href ? <A href={href}>{L(k)}</A> : L(k)}</dt>
            <dd className="mt-1 text-sm text-gray-900 sm:col-span-2 sm:mt-0 dark:text-white" data-fact={keyOf(k)}><Rich value={v} /></dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

// A tile that would say 0 is left out: the section that lists those things says why there are none.
export function Stats({ items }: { items: { value: ReactNode; label: string; href?: string }[] }) {
  const said = items.filter((s) => s.value !== 0);
  return said.length ? <Grid cols="sm:grid-cols-2 xl:grid-cols-4">{said.map((s) => <Stat key={s.label} value={s.value} label={s.label} href={s.href} />)}</Grid> : null;
}

export function Badges({ title, titleHref, items, empty }: { title: ReactNode; titleHref?: string; items: Lingual[]; empty: Lingual }) {
  return (
    <Card title={title} href={titleHref}>
      {items.length ? (
        <div className="flex flex-wrap gap-2">
          {items.map((it, i) => <div key={i} className="inline-flex items-center rounded-md bg-gray-100 px-2.5 py-1 text-sm text-gray-900 dark:bg-gray-700 dark:text-white">{L(it)}</div>)}
        </div>
      ) : <Empty text={empty} />}
    </Card>
  );
}

export function Actions({ title, items }: { title: ReactNode; items: { text: Lingual; href: string }[] }) {
  return (
    <Card title={title}>
      <div className="flex flex-wrap gap-3">
        {items.map((a) => (
          <ButtonLink key={a.href} href={a.href} data-action variant="alternative">{L(a.text)}</ButtonLink>
        ))}
      </div>
    </Card>
  );
}

export function Table({ spec }: { spec: TableSpec }) {
  if (!spec.rows.length) return <Card title={spec.title} href={spec.titleHref} subtitle={spec.subtitle === undefined ? undefined : L(spec.subtitle as Lingual)}><Empty text={spec.empty} /></Card>;
  return <DataTable spec={spec} />;
}

const RENDER: Record<string, (s: Spec) => ReactNode> = {
  facts: (s) => <Facts title={s.title!} rows={s.rows} />,
  stats: (s) => <Stats items={s.items} />,
  badges: (s) => <Badges title={s.title!} titleHref={s.titleHref} items={s.items} empty={s.empty} />,
  actions: (s) => <Actions title={s.title!} items={s.items} />,
  table: (s) => <Table spec={s as unknown as TableSpec} />,
  ego: (s) => <Ego title={s.title!} label={s.label} nodes={s.nodes} edges={s.edges} />,
  graph: (s) => <Relations id={s.id} kind={s.kind} noun={s.noun} title={s.title!} label={s.label} nodes={s.nodes} edges={s.edges} />,
  hops: (s) => <Hops id={s.id} title={s.title!} label={s.label} series={s.series} />,
  bars: (s) => <Bars id={s.id} title={s.title!} label={s.label} items={s.items} series={s.series} unit={s.unit} />,
};

export function Sections({ specs }: { specs: Spec[] }) {
  return <>{specs.map((s, i) => <Fragment key={i}>{RENDER[s.component](s)}</Fragment>)}</>;
}
