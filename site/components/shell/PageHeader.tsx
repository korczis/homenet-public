// The Flowbite Pro page header: breadcrumb (homenet › catalogue › entity), the title with the
// entity's kind (a link to its catalogue), and the lead (on an entity page, with its glossary terms linked). Every page
// starts with it.
import { pageHref } from '../../src/lib/links.mjs';
import { ButtonLink } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { Rich, type Inline } from '../sections/Rich';

export interface Crumb { title: string; href?: string }

export function PageHeader({ title, lead, leadCs, leadAside, leadTerms, crumbs, kindLabel }: { title: string; lead: string; leadCs?: string; leadAside?: boolean; leadTerms?: Inline; crumbs: Crumb[]; kindLabel?: string }) {
  // The English lead (with its glossary terms linked when given); the Czech lead is authored.
  const en = leadTerms === undefined ? lead : <Rich value={leadTerms} />;
  // The kind's label leads to its catalogue, the crumb above the entity, when there is one.
  const kindHref = crumbs.length > 1 ? crumbs[0].href : undefined;
  return (
    <div className="block items-center justify-between border-b border-gray-200 bg-white p-4 sm:flex lg:mt-1.5 dark:border-gray-700 dark:bg-gray-800">
      <div className="mb-1 w-full">
        <nav className="mb-5 flex" aria-label="Breadcrumb">
          <ol className="inline-flex items-center space-x-1 md:space-x-2 rtl:space-x-reverse">
            <li className="inline-flex items-center">
              <a href={pageHref('overview')} className="inline-flex min-h-11 items-center text-base text-gray-700 hover:text-primary-600 sm:min-h-0 sm:text-sm dark:text-gray-300 dark:hover:text-white">
                <Icon name="overview" className="me-2.5 h-5 w-5" />homenet
              </a>
            </li>
            {crumbs.map((c) => (
              <li key={c.title}>
                <div className="flex items-center">
                  <Icon name="chevron" className="h-6 w-6 text-gray-400" />
                  {c.href
                    ? <a href={c.href} className="ms-1 inline-flex min-h-11 items-center text-base font-medium text-gray-700 hover:text-primary-600 sm:min-h-0 sm:text-sm md:ms-2 dark:text-gray-300 dark:hover:text-white">{c.title}</a>
                    : <span className="ms-1 text-base font-medium text-gray-500 sm:text-sm md:ms-2 dark:text-gray-400" aria-current="page">{c.title}</span>}
                </div>
              </li>
            ))}
          </ol>
        </nav>
        <h1 className="text-xl font-semibold text-gray-900 sm:text-2xl dark:text-white">
          {kindLabel && kindHref
            ? <a href={kindHref} className="me-2 text-base font-medium text-gray-500 underline decoration-dotted underline-offset-4 hover:text-primary-600 dark:text-gray-400 dark:hover:text-white" data-kind-label>{kindLabel}</a>
            : kindLabel ? <span className="me-2 text-base font-medium text-gray-500 dark:text-gray-400" data-kind-label>{kindLabel}</span> : null}
          {title}
        </h1>
        {/* A bilingual lead when a Czech one is authored; otherwise the English lead, set aside
            (data-lang-aside) when it is a verbatim governance/technical body (a rule, a document). */}
        <p className="mt-2 text-base text-gray-500 dark:text-gray-400" data-lead>{leadCs === undefined
          ? (leadAside ? <span data-lang-aside>{en}</span> : en)
          : (<><span lang="cs">{leadCs}</span><span lang="en" className="mt-1 block text-gray-500 dark:text-gray-400">{en}</span></>)}</p>
      </div>
    </div>
  );
}

export interface PagerLink { file: string; title: string }

export function Pager({ prev, next }: { prev: PagerLink | null; next: PagerLink | null }) {
  if (!prev && !next) return null;
  const a = (e: PagerLink | null, dir: 'prev' | 'next') => (e ? (
    <ButtonLink href={e.file} rel={dir} data-pager={dir} variant="alternative" className="gap-2">
      {dir === 'prev' ? <Icon name="arrowLeft" className="h-4 w-4" /> : null}{e.title}{dir === 'next' ? <Icon name="arrowRight" className="h-4 w-4" /> : null}
    </ButtonLink>
  ) : <span />);
  return <nav className="flex justify-between gap-3" aria-label="Previous and next">{a(prev, 'prev')}{a(next, 'next')}</nav>;
}

// The body of a page under its header: the Pro gutter and vertical rhythm.
export function Body({ children }: { children: React.ReactNode }) {
  return <div className="space-y-4 px-4 pt-6">{children}</div>;
}
