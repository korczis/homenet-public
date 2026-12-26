---
title: baselines
description: The findings the information-architecture gates still tolerate - stub pages and unlinked names - lists that only shrink.
audience: developers
---

# site/tests/unit/baselines/

What the information-architecture gates (`src/lib/ia.mjs`, `scripts/ia-gate.mjs`) still
tolerate today, rule `project.every-entity-has-a-page`.

- `stub-pages.json` lists the pages with fewer than three data-derived sections, as `kind:id`.
- `unlinked-mentions.json` lists the badges, labels and headings that name an entity or a
  collection without being a link, as the page and the text separated by a tab.

Both lists only shrink. The gate refuses a finding they lack and an entry it no longer finds.
After a slice that adds detail or links, `node scripts/ia-gate.mjs --write-baseline` (in
`site/`, after `yarn build`) rewrites them; never add an entry by hand.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`bilingual-pages.json`](bilingual-pages.json) | The pages whose main content is still one language only, as file names, that the bilingual gate still tolerates. Only shrinks: rewrite with node scripts/bilingual-gate.mjs --write-baseline, never by hand. |
| [`stub-pages.json`](stub-pages.json) | The pages the stub gate still tolerates (fewer than three data-derived sections), as kind:id. Only shrinks: rewrite with node scripts/ia-gate.mjs --write-baseline, never by hand. |
| [`unlinked-mentions.json`](unlinked-mentions.json) | The badges, labels and headings that name an entity or a collection without a link, as the page and the text separated by a tab, that the gate still tolerates. Only shrinks: rewrite with node scripts/ia-gate.mjs --write-baseline, never by hand. |
<!-- gen:contents:end -->
