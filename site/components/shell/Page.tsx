// One page inside the shell: its schema.org description, the page header with the breadcrumb
// (left out when the page's own hero carries the h1: `header: false` in PAGES), the body, and
// the pager to the previous and next entity of the same kind.
import type { ReactNode } from 'react';
import { Body, PageHeader, Pager, type Crumb, type PagerLink } from './PageHeader';

export interface PageMeta {
  file: string; title: string; lead: string; crumbs: Crumb[]; kindLabel?: string;
  pager?: { prev: PagerLink | null; next: PagerLink | null }; jsonld: object; header?: boolean;
}

export function Page({ meta, children }: { meta: PageMeta; children: ReactNode }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(meta.jsonld).replace(/</g, '\\u003c') }} />
      {meta.header === false ? null : <PageHeader title={meta.title} lead={meta.lead} crumbs={meta.crumbs} kindLabel={meta.kindLabel} />}
      <Body>
        {children}
        {meta.pager ? <Pager prev={meta.pager.prev} next={meta.pager.next} /> : null}
      </Body>
    </>
  );
}
