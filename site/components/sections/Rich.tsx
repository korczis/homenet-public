// Inline content of a section spec (src/lib/routes.mjs): text, arrays, and the nodes for an
// entity link (a glossary term's with its definition), an external link, code, bold, a badge (a link
// when it names a facet value) and a measured state. No HTML strings: what
// the data says is rendered as React elements, so it is escaped and every link is one component.
import type { ReactNode } from 'react';
import { A } from '../ui/Link';
import { Badge, type ToneName } from '../ui/Tone';

export type Inline =
  | string | number | null | undefined | Inline[]
  | { link: string; text: string; entity?: string; term?: boolean; title?: string }
  | { code: string } | { b: string }
  | { aside: Inline }
  | { badge: string; tone: string; severity?: string; link?: string; entity?: string }
  | { up: boolean; text: string };

// The one anchor of the site (components/ui/Link.tsx), re-exported for the pages that render rich text.
export { A };

export function Rich({ value }: { value: Inline }): ReactNode {
  if (value === null || value === undefined) return null;
  if (Array.isArray(value)) return value.map((v, i) => <Rich key={i} value={v} />);
  if (typeof value !== 'object') return String(value);
  if ('badge' in value) {
    const badge = <span data-severity={value.severity}><Badge tone={value.tone as ToneName}>{value.badge}</Badge></span>;
    // A badge that names a facet value is the link to its page (src/lib/routes.mjs facetLink).
    return value.link ? <A href={value.link} entity={value.entity}>{badge}</A> : badge;
  }
  if ('link' in value) {
    // A glossary term (src/lib/routes.mjs withTerms): dotted underline, its definition on hover.
    const term = value.term ? 'term-link underline decoration-dotted underline-offset-4' : undefined;
    return <A href={value.link} entity={value.entity} title={value.title} className={term}>{value.text}</A>;
  }
  if ('code' in value) return <code>{value.code}</code>;
  // A verbatim document set aside: a governance or technical body quoted as it stands, English on
  // purpose. The bilingual gate skips a data-lang-aside subtree (src/lib/bilingual.mjs).
  if ('aside' in value) return <span data-lang-aside><Rich value={value.aside} /></span>;
  if ('b' in value) return <b>{value.b}</b>;
  return <span data-up={String(value.up)}>{value.text}</span>;
}
