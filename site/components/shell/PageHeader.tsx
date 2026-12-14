// The Flowbite Pro page header: breadcrumb (homenet › catalogue › entity), the title with the
// entity's kind, and the lead. Every page starts with it.
import { pageHref } from '../../src/lib/links.mjs';
import { Icon } from '../ui/Icon';

export interface Crumb { title: string; href?: string }

export function PageHeader({ title, lead, crumbs, kindLabel }: { title: string; lead: string; crumbs: Crumb[]; kindLabel?: string }) {
  return (
    <div className="block items-center justify-between border-b border-gray-200 bg-white p-4 sm:flex lg:mt-1.5 dark:border-gray-700 dark:bg-gray-800">
      <div className="mb-1 w-full">
        <nav className="mb-5 flex" aria-label="Breadcrumb">
          <ol className="inline-flex items-center space-x-1 md:space-x-2 rtl:space-x-reverse">
            <li className="inline-flex items-center">
              <a href={pageHref('overview')} className="inline-flex items-center text-gray-700 hover:text-primary-600 dark:text-gray-300 dark:hover:text-white">
                <Icon name="overview" className="me-2.5 h-5 w-5" />homenet
              </a>
            </li>
            {crumbs.map((c) => (
              <li key={c.title}>
                <div className="flex items-center">
                  <Icon name="chevron" className="h-6 w-6 text-gray-400" />
                  {c.href
                    ? <a href={c.href} className="ms-1 text-sm font-medium text-gray-700 hover:text-primary-600 md:ms-2 dark:text-gray-300 dark:hover:text-white">{c.title}</a>
                    : <span className="ms-1 text-sm font-medium text-gray-400 md:ms-2 dark:text-gray-500" aria-current="page">{c.title}</span>}
                </div>
              </li>
            ))}
          </ol>
        </nav>
        <h1 className="text-xl font-semibold text-gray-900 sm:text-2xl dark:text-white">
          {kindLabel ? <span className="me-2 text-base font-medium text-gray-500 dark:text-gray-400" data-kind-label>{kindLabel}</span> : null}
          {title}
        </h1>
        <p className="mt-2 text-base text-gray-500 dark:text-gray-400">{lead}</p>
      </div>
    </div>
  );
}

export interface PagerLink { file: string; title: string }

export function Pager({ prev, next }: { prev: PagerLink | null; next: PagerLink | null }) {
  if (!prev && !next) return null;
  const a = (e: PagerLink | null, dir: 'prev' | 'next') => (e ? (
    <a href={e.file} rel={dir} data-pager={dir}
      className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-900 hover:bg-gray-100 dark:border-gray-600 dark:bg-gray-800 dark:text-white dark:hover:bg-gray-700">
      {dir === 'prev' ? <Icon name="arrowLeft" className="h-4 w-4" /> : null}{e.title}{dir === 'next' ? <Icon name="arrowRight" className="h-4 w-4" /> : null}
    </a>
  ) : <span />);
  return <nav className="flex justify-between gap-3" aria-label="Previous and next">{a(prev, 'prev')}{a(next, 'next')}</nav>;
}

// The body of a page under its header: the Pro gutter and vertical rhythm.
export function Body({ children }: { children: React.ReactNode }) {
  return <div className="space-y-4 px-4 pt-6">{children}</div>;
}
