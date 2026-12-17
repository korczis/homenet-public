// The one text link of the site, in the Flowbite Pro link style: an entity page
// (data-entity="kind:id"), a page, an anchor or a URL. Every other attribute passes through,
// so a view adds its data-* hooks and handlers without writing the link's classes again.
import type { AnchorHTMLAttributes } from 'react';

export const LINK = 'font-medium text-primary-700 hover:underline dark:text-primary-300';

export function A({ href, entity, className, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { entity?: string }) {
  return <a href={href} data-entity={entity} className={className ? `${LINK} ${className}` : LINK} {...rest} />;
}
