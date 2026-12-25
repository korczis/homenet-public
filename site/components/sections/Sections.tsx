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

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Spec = { component: string; title?: string; [key: string]: any };

const Empty = ({ text }: { text: string }) => <p className="text-sm text-gray-500 dark:text-gray-400" data-empty>{text}</p>;

export function Facts({ title, rows }: { title: string; rows: [string, Inline, string?][] }) {
  return (
    <Card title={title}>
      <dl className="divide-y divide-gray-200 dark:divide-gray-700">
        {rows.map(([k, v, href]) => (
          <div key={k} className="py-3 sm:grid sm:grid-cols-3 sm:gap-4">
            <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">{href ? <A href={href}>{k}</A> : k}</dt>
            <dd className="mt-1 text-sm text-gray-900 sm:col-span-2 sm:mt-0 dark:text-white" data-fact={k}><Rich value={v} /></dd>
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

export function Badges({ title, titleHref, items, empty }: { title: string; titleHref?: string; items: Inline[]; empty: string }) {
  return (
    <Card title={title} href={titleHref}>
      {items.length ? (
        <div className="flex flex-wrap gap-2">
          {items.map((it, i) => <span key={i} className="inline-flex items-center rounded-md bg-gray-100 px-2.5 py-1 text-sm text-gray-900 dark:bg-gray-700 dark:text-white"><Rich value={it} /></span>)}
        </div>
      ) : <Empty text={empty} />}
    </Card>
  );
}

export function Actions({ title, items }: { title: string; items: { text: string; href: string }[] }) {
  return (
    <Card title={title}>
      <div className="flex flex-wrap gap-3">
        {items.map((a) => (
          <ButtonLink key={a.href} href={a.href} data-action variant="alternative">{a.text}</ButtonLink>
        ))}
      </div>
    </Card>
  );
}

export function Table({ spec }: { spec: TableSpec }) {
  if (!spec.rows.length) return <Card title={spec.title} href={spec.titleHref} subtitle={spec.subtitle}><Empty text={spec.empty} /></Card>;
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
