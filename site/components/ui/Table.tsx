// The Flowbite Pro table, the one place its class lists live: a scrolling frame, the gray head
// row, and the body with its dividers. `Tr` is a row (hover: the Pro hover), `Td` a cell, a row
// header when `head` is set; `wide` lets a long text wrap. A component outside components/ui/
// never writes a table's classes (tests/unit/ui-layer).
import type { HTMLAttributes, ReactNode, TableHTMLAttributes, TdHTMLAttributes } from 'react';

export function Table({ head, children, ...rest }: TableHTMLAttributes<HTMLTableElement> & { head: ReactNode[] }) {
  return (
    <div className="relative overflow-x-auto rounded-lg focus-visible:outline-2 focus-visible:outline-primary-700 dark:focus-visible:outline-primary-300" tabIndex={0}>
      <table className="min-w-full divide-y divide-gray-200 text-left text-base sm:text-sm dark:divide-gray-600" {...rest}>
        <thead className="bg-gray-50 dark:bg-gray-700">
          <tr>
            {head.map((h, i) => (
              <th key={i} scope="col" className="px-4 py-3 text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-300">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 bg-white dark:divide-gray-700 dark:bg-gray-800">{children}</tbody>
      </table>
    </div>
  );
}

export function Tr({ hover, ...rest }: HTMLAttributes<HTMLTableRowElement> & { hover?: boolean }) {
  return <tr className={hover ? 'hover:bg-gray-100 dark:hover:bg-gray-700' : undefined} {...rest} />;
}

export function Td({ head, wide, muted, className, ...rest }: TdHTMLAttributes<HTMLTableCellElement> & { head?: boolean; wide?: boolean; muted?: boolean }) {
  const cls = ['px-4 py-3 [&_a]:inline-block [&_a]:min-h-6 [&_a]:min-w-6 [&_a]:leading-6', head ? 'font-medium' : 'font-normal', muted ? 'text-gray-500 dark:text-gray-400' : 'text-gray-900 dark:text-white',
    wide ? 'min-w-[16rem] max-w-xl' : 'whitespace-nowrap', className].filter(Boolean).join(' ');
  return head ? <th scope="row" className={cls} {...rest} /> : <td className={cls} {...rest} />;
}
