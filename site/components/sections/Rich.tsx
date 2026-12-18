// Inline content of a section spec (src/lib/routes.mjs): text, arrays, and the nodes for an
// entity link (a glossary term's with its definition), an external link, code, bold, a badge and a measured state. No HTML strings: what
// the data says is rendered as React elements, so it is escaped and every link is one component.
import type { ReactNode } from 'react';
import { A } from '../ui/Link';
import { Badge, type ToneName } from '../ui/Tone';

export type Inline =
  | string | number | null | undefined | Inline[]
  | { link: string; text: string; entity?: string; term?: boolean; title?: string }
  | { code: string } | { b: string }
  | { badge: string; tone: string; severity?: string }
  | { up: boolean; text: string };

// The one anchor of the site (components/ui/Link.tsx), re-exported for the pages that render rich text.
export { A };

export function Rich({ value }: { value: Inline }): ReactNode {
  if (value === null || value === undefined) return null;
  if (Array.isArray(value)) return value.map((v, i) => <Rich key={i} value={v} />);
  if (typeof value !== 'object') return String(value);
  if ('link' in value) {
    // A glossary term (src/lib/routes.mjs withTerms): dotted underline, its definition on hover.
    const term = value.term ? 'term-link underline decoration-dotted underline-offset-4' : undefined;
    return <A href={value.link} entity={value.entity} title={value.title} className={term}>{value.text}</A>;
  }
  if ('code' in value) return <code>{value.code}</code>;
  if ('b' in value) return <b>{value.b}</b>;
  if ('badge' in value) return <span data-severity={value.severity}><Badge tone={value.tone as ToneName}>{value.badge}</Badge></span>;
  return <span data-up={String(value.up)}>{value.text}</span>;
}
