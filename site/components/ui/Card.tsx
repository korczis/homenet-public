// The Flowbite Pro card: a white (dark: gray-800) surface with the Pro padding scale, an
// optional title (text-xl bold; a link when it has an href) and subtitle. Every section of every page sits in one.
import type { ReactNode } from 'react';
import { A } from './Link';

export function Card({ title, href, subtitle, id, className = '', children }: {
  title?: ReactNode; href?: string; subtitle?: ReactNode; id?: string; className?: string; children: ReactNode;
}) {
  return (
    <div id={id} className={`rounded-lg bg-white p-4 shadow-sm sm:p-6 xl:p-8 dark:bg-gray-800 ${className}`}>
      {title ? <h3 className="mb-2 text-xl font-bold leading-none text-gray-900 dark:text-white">{href ? <A href={href}>{title}</A> : title}</h3> : null}
      {title && subtitle ? <p className="mb-4 text-base font-normal text-gray-500 dark:text-gray-400">{subtitle}</p> : null}
      {children}
    </div>
  );
}

// Body text of a card, muted as in the Pro templates.
export function P({ children }: { children: ReactNode }) {
  return <p className="mb-4 text-base text-gray-500 dark:text-gray-400">{children}</p>;
}

// A responsive grid of cards (gap-4, the Pro rhythm).
export function Grid({ cols, children }: { cols: string; children: ReactNode }) {
  return <div className={`grid grid-cols-1 gap-4 ${cols}`}>{children}</div>;
}
