// Inline content of a section spec (src/lib/routes.mjs): text, arrays, and the nodes for an
// entity link, an external link, code, bold, a badge and a measured state. No HTML strings: what
// the data says is rendered as React elements, so it is escaped and every link is one component.
import type { ReactNode } from 'react';
import { Badge, type ToneName } from '../ui/Tone';

export type Inline =
  | string | number | null | undefined | Inline[]
  | { link: string; text: string; entity?: string }
  | { code: string } | { b: string }
  | { badge: string; tone: string; severity?: string }
  | { up: boolean; text: string };

export const LINK = 'font-medium text-primary-700 hover:underline dark:text-primary-500';

// The one anchor of the site: an entity page (data-entity="kind:id"), a page or a URL.
export function A({ href, entity, children }: { href: string; entity?: string; children: ReactNode }) {
  return <a href={href} data-entity={entity} className={LINK}>{children}</a>;
}

export function Rich({ value }: { value: Inline }): ReactNode {
  if (value === null || value === undefined) return null;
  if (Array.isArray(value)) return value.map((v, i) => <Rich key={i} value={v} />);
  if (typeof value !== 'object') return String(value);
  if ('link' in value) return <A href={value.link} entity={value.entity}>{value.text}</A>;
  if ('code' in value) return <code>{value.code}</code>;
  if ('b' in value) return <b>{value.b}</b>;
  if ('badge' in value) return <span data-severity={value.severity}><Badge tone={value.tone as ToneName}>{value.badge}</Badge></span>;
  return <span data-up={String(value.up)}>{value.text}</span>;
}
