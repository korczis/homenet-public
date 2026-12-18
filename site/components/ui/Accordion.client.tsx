'use client';
// The Flowbite Pro accordion item, the one place its class lists live: a heading button that
// opens and closes its body (aria-expanded, aria-controls), the body in the static markup and
// hidden while closed. The state is its caller's, so a view keeps it in the address. A record
// with a page of its own passes `link`: its head is then the link to that page, and the arrow
// beside it is the button (a link inside a button is not valid HTML).
import type { ReactNode } from 'react';
import { A } from './Link';

const HEAD = 'flex w-full items-center justify-between gap-3 border border-gray-200 p-4 text-left font-medium text-gray-500 hover:bg-gray-100 focus:ring-4 focus:ring-gray-200 dark:border-gray-700 dark:text-gray-400 dark:hover:bg-gray-800 dark:focus:ring-gray-800';
const OPEN = 'bg-gray-100 text-gray-900 dark:bg-gray-800 dark:text-white';

const ROW = 'flex items-center justify-between gap-3 border border-gray-200 ps-4 font-medium dark:border-gray-700';
const ARROW = 'flex min-h-14 min-w-14 shrink-0 items-center justify-center text-gray-500 hover:bg-gray-100 focus:ring-4 focus:ring-gray-200 dark:text-gray-400 dark:hover:bg-gray-800 dark:focus:ring-gray-800';

export interface RecordLink { href: string; entity: string; label: string }

export function AccordionItem({ id, open, onToggle, head, link, children }: { id: string; open: boolean; onToggle: () => void; head: ReactNode; link?: RecordLink; children: ReactNode }) {
  const arrow = <svg className={`h-3 w-3 shrink-0 ${open ? '' : 'rotate-180'}`} aria-hidden="true" fill="none" viewBox="0 0 10 6"><path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5 5 1 1 5" /></svg>;
  const button = (
    <button type="button" aria-label={link && `Read ${link.label} here`} aria-expanded={open} aria-controls={`${id}-body`} onClick={onToggle} className={link ? ARROW : open ? `${HEAD} ${OPEN}` : HEAD}>
      {link ? null : <span>{head}</span>}{arrow}
    </button>
  );
  return (
    <div id={id} data-record={id} className="scroll-mt-24">
      {link
        ? <div className={open ? `${ROW} ${OPEN}` : ROW}><h4><A href={link.href} entity={link.entity} className="inline-block py-4">{head}</A></h4>{button}</div>
        : <h4>{button}</h4>}
      <div id={`${id}-body`} hidden={!open} className="border border-t-0 border-gray-200 p-4 dark:border-gray-700">{children}</div>
    </div>
  );
}
