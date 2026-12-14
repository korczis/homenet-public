'use client';
// The Flowbite Pro accordion item, the one place its class lists live: a heading button that
// opens and closes its body (aria-expanded, aria-controls), the body in the static markup and
// hidden while closed. The state is its caller's, so a view keeps it in the address.
import type { ReactNode } from 'react';

const HEAD = 'flex w-full items-center justify-between gap-3 border border-gray-200 p-4 text-left font-medium text-gray-500 hover:bg-gray-100 focus:ring-4 focus:ring-gray-200 dark:border-gray-700 dark:text-gray-400 dark:hover:bg-gray-800 dark:focus:ring-gray-800';
const OPEN = 'bg-gray-100 text-gray-900 dark:bg-gray-800 dark:text-white';

export function AccordionItem({ id, open, onToggle, head, children }: { id: string; open: boolean; onToggle: () => void; head: ReactNode; children: ReactNode }) {
  return (
    <div id={id} data-record={id} className="scroll-mt-24">
      <h4>
        <button type="button" aria-expanded={open} aria-controls={`${id}-body`} onClick={onToggle} className={open ? `${HEAD} ${OPEN}` : HEAD}>
          <span>{head}</span>
          <svg className={`h-3 w-3 shrink-0 ${open ? '' : 'rotate-180'}`} aria-hidden="true" fill="none" viewBox="0 0 10 6"><path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5 5 1 1 5" /></svg>
        </button>
      </h4>
      <div id={`${id}-body`} hidden={!open} className="border border-t-0 border-gray-200 p-4 dark:border-gray-700">{children}</div>
    </div>
  );
}
