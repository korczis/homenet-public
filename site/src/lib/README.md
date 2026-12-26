---
title: lib
description: Pure derivations over the public data, the route and page registry, Mermaid sources, the search ranking and the API.
audience: developers; anyone checking how a number on the site is computed
---

# src/lib/

Plain ES modules, importable by Node without a build step. The Next.js app, the build scripts,
the README generator and the MCP server all use them.

| File | Runs in | What it does |
| --- | --- | --- |
| `model.mjs` | Node and browser | counts, Dijkstra and single points of failure, split-horizon answers, chart series, URL state, ecosystem graph and radial layout, the monitoring pipeline and its failure model, layered DAG layout, installer steps, shell tokens, the palette |
| `routes.mjs` | Node and browser | every entity, its route, breadcrumbs, pager, search entry and page sections, the catalogues, and the rich inline content their text is made of, with glossary terms linked at their first mention in a lead, a fact or a catalogue's prose; facets (`FACETS`): every value of a grouping field as its own page, linked wherever it shows |
| `site.mjs` | Node and browser | the story pages (each with its sidebar group; the groups are derived), the route table of every exported file, canonical addresses, the sidebar's current item |
| `links.mjs` | Node and browser | the one link layer: `pageHref` (a story page by id), `fileHref` (a route file, checked against the route table), `linkTo` and `file` |
| `seo.mjs` | Node and browser | what a link preview and a search engine read on every route: the site's preview image (`og.png`, one card rendered from the data) and the BreadcrumbList of the breadcrumb a page shows |
| `deploy.mjs` | Node and browser | the one deployment configuration: the repository, the Pages address and base path, raw files and the published data, checked to agree before every build |
| `search.mjs` | Node and browser | the ranking of the global search |
| `diagrams.mjs` | Node | Mermaid sources (topology, DNS sequence, pipeline, review loop, tooling, install flow) |
| `source.mjs` | Node | reads the public data, the installer and the commit the build is made from |
| `docs.mjs` | Node | renders the public repository's Markdown as site pages: slugs, anchored headings, table of contents, rewritten links, glossary terms linked at their first mention per block, Mermaid segments, search entries |
| `docs-source.mjs` | Node | lists the public tree in either repository (the tree the export writes) and reads its documents |
| `views.mjs` | Node and browser | the views the API files and the tools answer with: a machine with everything known about it, the machine list, a route, a DNS answer, the alert rules, measured hops, decisions |
| `registry.mjs` | Node and browser | `TOOLS`, the one place a tool is declared (MCP, WebMCP, `llms.txt`), the entity tables, SQL over them, example queries, what-if |
| `api.mjs` | Node and browser | assembles the static JSON API (`api/*.json`), its OpenAPI 3.1 document and the validator every file passes, and `llms.txt`; `callTool` runs a tool of `TOOLS` |

No number on the site is typed by hand: each comes from a function here.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`api.mjs`](api.mjs) | The machine-readable surfaces of the public site, assembled: a static JSON API under api/, the |
| [`bilingual.mjs`](bilingual.mjs) | Is a built page bilingual (Czech and English)? |
| [`deploy.mjs`](deploy.mjs) | The one deployment configuration: where the public repository and its GitHub Pages site live. next.config.mjs (the base path), src/lib/site.mjs (canonical addresses, the installer line), src/lib/docs.mjs (links and images into the repository), mcp/server.mjs (the published data), playwright.config.mjs and scripts/serve.mjs (the base the export is served under) read it, so a move of the repository or the site is one edit here. checkDeploy() refuses a configuration whose site address and base path disagree; next.config.mjs runs it, so such a change fails `next build`. |
| [`diagrams.mjs`](diagrams.mjs) | Mermaid sources derived from the public data. |
| [`docs-source.mjs`](docs-source.mjs) | Where the site's documentation comes from, at build time (Node only): the Markdown files of the public repository's tree, read in either tree. |
| [`docs.mjs`](docs.mjs) | The documentation the public repository publishes, as site pages: one page per Markdown file of the public tree (src/lib/docs-source.mjs lists them), rendered at build time by marked with anchored headings, an on-page table of contents, relative links rewritten to site routes (or to the file on GitHub, or to plain text when the file is not public), glossary terms linked to their pages at their first mention in each block, and Mermaid blocks kept apart for components/viz/Mermaid.client.tsx. |
| [`graph-layout.mjs`](graph-layout.mjs) | A GraphSpec (src/lib/graph-spec.mjs) with its positions, at build time (Node only). |
| [`graph-preset.mjs`](graph-preset.mjs) | The arrangements (the positions a GraphSpec is drawn at) that need no layout engine: the frame of the Ecosystem page, the neighbourhood of an entity, and the rows of a phone. |
| [`graph-spec.mjs`](graph-spec.mjs) | The renderer-neutral graph: what a graph view draws, built from the public data and nothing else, so the library that draws it (components/viz/Graph.client.tsx picks one) can change in one place. |
| [`graph-view.mjs`](graph-view.mjs) | The geometry a graph renderer needs, without the renderer: how a drawing fits its box, where the middle of an edge is, which edge a click means, and an edge's bend points as the weights and distances Cytoscape.js draws segments from. |
| [`h5bp.mjs`](h5bp.mjs) | The HTML5 Boilerplate files of the site, derived from the data and the route layer, never typed: the web app manifest (name, description, colours, shortcuts to the story pages and the largest catalogues), the icon, humans.txt (who and what built it, the tools of the last measurement) and .well-known/security.txt (RFC 9116: where to report, until when the file is valid). scripts/h5bp.mjs writes them into the export after the build (the site has no route handlers and no route config: rule project.site-static-only); layout.tsx links them. |
| [`ia.mjs`](ia.mjs) | The information-architecture gates (owner, 2026-12-18): every routed page is detailed, not a stub, and every badge, label and heading that names an entity or a collection is a link to it. |
| [`links.mjs`](links.mjs) | The one link layer of the site. |
| [`model.mjs`](model.mjs) | Pure derivations over public/homenet.json and public/ecosystem.json. |
| [`registry.mjs`](registry.mjs) | The one registry of the machine-facing surfaces: every entity kind of the route table (KINDS in routes.mjs) becomes one tool, one API file (api/entities/<tool>.json) and one SQL table; `query` runs SQL over those tables, `what_if` takes nodes and links down. |
| [`routes.mjs`](routes.mjs) | Every entity of the public data gets its own route, its own page and its own link, all derived: the route table, the breadcrumbs, the search index, the sidebar counts and every cross-link come from here, never from a typed list. |
| [`search.mjs`](search.mjs) | The ranking of the global search over data/search.json (routes.mjs searchIndex): every word of the query must appear in the title, kind or text; an exact title ranks first, then a title that starts with the first word, then one that contains it. |
| [`seo.mjs`](seo.mjs) | What a search engine and a link preview read on every route, derived from the one route layer: the site's preview image (og:image, the same 1200 x 630 card for every route, rendered at build time by scripts/build.mjs from the data) and the schema.org BreadcrumbList of the breadcrumb the page shows (crumbs() in routes.mjs, the PageHeader). |
| [`site.mjs`](site.mjs) | The site's own registry, shared by the Next.js app, the build script, the README generators and the API: the story pages and their sidebar groups, the public addresses, and the route table that maps every exported X.html file to what it shows. |
| [`source.mjs`](source.mjs) | Where the site's data comes from, at build time (Node only): the public data files with their schema checked, the optional installer, and the commit the build is made from. |
| [`views.mjs`](views.mjs) | The views of the API and the tools: one machine with everything known about it, the list of machines, a route, a DNS answer, the alert rules, the measured hops and the decisions. |
<!-- gen:contents:end -->
