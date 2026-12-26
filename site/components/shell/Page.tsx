// One page inside the shell: its schema.org description, the page header with the breadcrumb
// (left out when the page's own hero carries the h1: `header: false` in PAGES) and the same
// breadcrumb as a schema.org BreadcrumbList (src/lib/seo.mjs), the body, and the pager to the
// previous and next entity of the same kind.
import type { ReactNode } from 'react';
import { breadcrumbList } from '../../src/lib/seo.mjs';
import { Body, PageHeader, Pager, type Crumb, type PagerLink } from './PageHeader';
import type { Inline } from '../sections/Rich';

const ld = (o: object) => ({ __html: JSON.stringify(o).replace(/</g, '\\u003c') });

export interface PageMeta {
  file: string; title: string; lead: string; crumbs: Crumb[]; kindLabel?: string;
  // The lead as inline content with its glossary terms linked; `lead` stays the plain description.
  leadTerms?: Inline;
  // The Czech lead, shown above the English one; `lead` (English) stays the SEO description.
  leadCs?: string;
  // Set the English lead aside (data-lang-aside) when it is a verbatim governance/technical body.
  leadAside?: boolean;
  pager?: { prev: PagerLink | null; next: PagerLink | null }; jsonld: object; header?: boolean;
}

export function Page({ meta, children }: { meta: PageMeta; children: ReactNode }) {
  const header = meta.header !== false;
  const trail = header ? breadcrumbList(meta.crumbs, meta.file) : null;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={ld(meta.jsonld)} />
      {trail ? <script type="application/ld+json" data-breadcrumbs dangerouslySetInnerHTML={ld(trail)} /> : null}
      {header ? <PageHeader title={meta.title} lead={meta.lead} leadCs={meta.leadCs} leadAside={meta.leadAside} leadTerms={meta.leadTerms} crumbs={meta.crumbs} kindLabel={meta.kindLabel} /> : null}
      <Body>
        {children}
        {meta.pager ? <Pager prev={meta.pager.prev} next={meta.pager.next} /> : null}
      </Body>
    </>
  );
}
