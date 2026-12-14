---
title: docs
description: The Docs pages of the site, one per Markdown file the public repository publishes.
audience: developers changing the documentation pages
---

# components/pages/docs/

The documentation of the public repository, rendered as pages of the site at build time. The
documents are the Markdown files of the public tree (`src/lib/docs-source.mjs`, the same tree
`scripts/export-tree.mjs` writes), rendered by `src/lib/docs.mjs` with marked.

- `Docs.tsx`: the index (`docs.html`), two searchable tables of every document.
- `Doc.tsx`: one document (`docs-<slug>.html`) in Pro typography: anchored headings, the table
  of contents, Mermaid diagrams drawn by `components/viz/Mermaid.client.tsx`, a link between
  documents kept on the site, a link to any other public file sent to GitHub, a link to a file
  that is not public left as text.

The routes come from the route table (`routeTable(index, docs)` in `src/lib/site.mjs`), the
sidebar lists every document, and the search index carries their text.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`Doc.tsx`](Doc.tsx) | One document of the public repository (docs-<slug>.html), rendered at build time by src/lib/docs.mjs: the Markdown in Pro typography with anchored headings, its Mermaid diagrams drawn by the viz layer, and an aside with the table of contents and the file on GitHub. |
| [`Docs.tsx`](Docs.tsx) | Docs (docs.html): the catalogue of the documents, entities of the kind `doc` (src/lib/routes.mjs, rendered by src/lib/docs.mjs, read by src/lib/docs-source.mjs), in one searchable table per section: the public repository's own documents and the guides of the site's code. |
<!-- gen:contents:end -->
