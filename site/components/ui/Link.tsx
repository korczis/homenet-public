// The one text link of the site, in the Flowbite Pro link style: an entity page
// (data-entity="kind:id"), a page, an anchor or a URL. Every other attribute passes through,
// so a view adds its data-* hooks and handlers without writing the link's classes again.
import type { AnchorHTMLAttributes } from 'react';

export const LINK = 'font-medium text-primary-700 hover:underline dark:text-primary-300';
// A link that stands alone (a call to action, a crumb, a footer entry), not inside a sentence: a
// 44 px tap target on a phone. A link inside prose keeps its line (WCAG 2.5.8 inline exception).
export const TAP = 'inline-flex min-h-11 items-center sm:min-h-0';

export function A({ href, entity, cta, className, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { entity?: string; cta?: boolean }) {
  const cls = [LINK, cta ? TAP : '', className || ''].filter(Boolean).join(' ');
  return <a href={href} data-entity={entity} className={cls} {...rest} />;
}
