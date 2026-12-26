// The Flowbite Pro KPI card: a large tabular number, its label, an optional note; a link when it
// leads to the page that explains the number.
import type { ReactNode } from 'react';

export function Stat({ value, label, href, note }: { value: ReactNode; label: ReactNode; href?: string; note?: ReactNode }) {
  const inner = (
    <>
      <span className="text-2xl font-bold leading-none tabular-nums text-gray-900 sm:text-3xl dark:text-white" data-stat>{value}</span>
      <h3 className="mt-1 text-base font-normal text-gray-500 dark:text-gray-400">{label}</h3>
      {note ? <p className="mt-3 text-base text-gray-500 sm:text-sm dark:text-gray-400" data-stat-note>{note}</p> : null}
    </>
  );
  const cls = 'block rounded-lg bg-white p-4 shadow-sm sm:p-6 dark:bg-gray-800';
  return href
    ? <a href={href} className={`${cls} hover:bg-gray-100 dark:hover:bg-gray-700`}>{inner}</a>
    : <div className={cls}>{inner}</div>;
}
