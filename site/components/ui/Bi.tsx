// Bilingual reader text. Owner doctrine (2026-12-26): every product-facing surface is Czech and
// English. Callers pass one { cs, en } value, never two hand-written blocks, so the two languages
// cannot drift apart; each is tagged with its `lang` so a screen reader and a search engine read
// it in the right language. `Bi` is a block (Czech first, English under it, muted); `bit` makes a
// "Czech / English" string for the places that need a plain string (a section title, an aria-label).
import type { ReactNode } from 'react';

export type Bilingual = { cs: ReactNode; en: ReactNode };

export function Bi({ cs, en }: Bilingual) {
  return (
    <>
      <span lang="cs">{cs}</span>
      <span lang="en" className="mt-1 block text-gray-500 dark:text-gray-400">{en}</span>
    </>
  );
}

// Inline bilingual pair (Czech, then a muted English on the same line), for a short control label
// or button text where `Bi`'s block English would break the layout, and where a "cs / en" bit
// string is not allowed because a half is under six letters (Show, Open, Copy). Each half carries
// its `lang`, so the gate reads it as Czech and English, not as untranslated prose.
export function BiInline({ cs, en }: Bilingual) {
  return (
    <>
      <span lang="cs">{cs}</span>{' '}
      <span lang="en" className="text-gray-500 dark:text-gray-400">{en}</span>
    </>
  );
}

// A plain "Czech / English" string, for a section title or a label that must be a string.
export const bit = (cs: string, en: string) => `${cs} / ${en}`;
