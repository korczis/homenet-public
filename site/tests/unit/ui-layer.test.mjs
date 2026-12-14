// One UI layer: the Flowbite Pro class lists of a button, a table, a text link and an accordion
// live in components/ui/ only (Button, ButtonGroup, Table, Link, Accordion, Tone). A component
// anywhere else uses those primitives; it never writes a Pro button's focus ring, a table tag or
// the link's colour again, so a change of the Pro look is one edit.
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const SITE = new URL('../../', import.meta.url).pathname;
const UI = 'components/ui/';

// What only components/ui/ may write, each with the primitive to use instead.
export const SIGNS = [
  { name: 'a Pro button class list', re: /\bfocus:ring-\d\b/, use: 'Button, ButtonLink or ButtonGroup (components/ui/)' },
  { name: 'a table tag', re: /<(table|thead|tbody|th|td)[\s>]/, use: 'Table, Tr and Td (components/ui/Table.tsx), or DataTable' },
  { name: 'the Pro link colour', re: /text-primary-\d00 hover:underline/, use: 'A (components/ui/Link.tsx)' },
  { name: 'an accordion button', re: /aria-expanded=\{[^}]*\}\s+aria-controls=\{`\$\{id\}-body`\}/, use: 'AccordionItem (components/ui/Accordion.client.tsx)' },
];

const walk = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|mjs)$/.test(f) ? [p] : [];
});

// The findings of one source file: "path:line: <sign>; use <primitive>".
export function violations(path, text) {
  if (path.startsWith(UI)) return [];
  return text.split('\n').flatMap((line, i) => SIGNS.filter((s) => s.re.test(line) && !/^\s*\/\//.test(line))
    .map((s) => `${path}:${i + 1}: ${s.name}; use ${s.use}`));
}

describe('one UI layer (components/ui/)', () => {
  it('no component outside components/ui/ writes a Pro button, table, link or accordion by hand', () => {
    const files = ['components', 'app'].flatMap((d) => walk(join(SITE, d)));
    expect(files.length).toBeGreaterThan(20);
    expect(files.flatMap((f) => violations(relative(SITE, f), readFileSync(f, 'utf8')))).toEqual([]);
  });

  it('refuses each sign planted in a page, and lets components/ui/ hold them', () => {
    const planted = [
      '<button className="rounded-lg bg-primary-700 px-5 py-2.5 focus:ring-4 focus:ring-primary-300">Go</button>',
      '<table className="w-full"><thead><tr><th>a</th></tr></thead></table>',
      '<a className="font-medium text-primary-700 hover:underline" href="x">x</a>',
      '<button aria-expanded={open} aria-controls={`${id}-body`}>x</button>',
      '// a comment may name <table> and focus:ring-4',
    ].join('\n');
    expect(violations('components/pages/Planted.tsx', planted)).toEqual([
      'components/pages/Planted.tsx:1: a Pro button class list; use Button, ButtonLink or ButtonGroup (components/ui/)',
      'components/pages/Planted.tsx:2: a table tag; use Table, Tr and Td (components/ui/Table.tsx), or DataTable',
      'components/pages/Planted.tsx:3: the Pro link colour; use A (components/ui/Link.tsx)',
      'components/pages/Planted.tsx:4: an accordion button; use AccordionItem (components/ui/Accordion.client.tsx)',
    ]);
    expect(violations('components/ui/Planted.tsx', planted)).toEqual([]);
  });
});
