---
title: unit
description: Vitest tests of the model, the route table, every script, and every server component rendered through every route.
audience: developers
---

# site/tests/unit/

One file per module. They read the real public data, plus small synthetic graphs for edge
cases. `render.test.mjs` renders every route of the site with `react-dom/server`, the same tree
`next build` exports, and checks that every internal link resolves.
Network access is never used: fetches are injected.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`baselines/`](baselines/README.md) | The findings the information-architecture gates still tolerate - stub pages and unlinked names - lists that only shrink. |
| [`api.test.mjs`](api.test.mjs) |  |
| [`bilingual.test.mjs`](bilingual.test.mjs) | The bilingual model (src/lib/bilingual.mjs) and its gate (scripts/bilingual-gate.mjs): a page's main content is Czech and English, no prose block left in one language. |
| [`browser.test.mjs`](browser.test.mjs) | The browser-only platform files (scripts/browser.mjs): the self-hosted SQLite engine and the offline service worker generated from the export's own file list. |
| [`build.test.mjs`](build.test.mjs) | The post-export completer: it refuses an export that lacks a page of the route table, and writes every file that is not a page. |
| [`compare.test.mjs`](compare.test.mjs) |  |
| [`deploy.test.mjs`](deploy.test.mjs) | The one deployment configuration (src/lib/deploy.mjs): the site's address, its base path and the repository agree, and the build refuses a configuration where they do not. |
| [`diagrams.test.mjs`](diagrams.test.mjs) | The Mermaid sources the pages draw, derived from the data. |
| [`docs.test.mjs`](docs.test.mjs) | The documentation pages: src/lib/docs.mjs (slugs, front matter, link rewriting, rendering, search, pager) and src/lib/docs-source.mjs (the public tree in either repository). |
| [`e2e-coverage.test.mjs`](e2e-coverage.test.mjs) | The browser coverage gate, on a small fake export: a chunk with a sectioned source map whose sources are a client component and a shared module, V8 coverage of it, the unit suite's coverage, exemptions with and without a reason, and a client component no test loaded. |
| [`ecosystem.test.mjs`](ecosystem.test.mjs) | scripts/ecosystem.mjs: the forge listings, the workspace scan over a fixture tree of real git repositories, the snapshot and its offline check. |
| [`features.test.mjs`](features.test.mjs) | The feature existence matrix (scripts/features.mjs): the records it reads, each column it judges, the gate's findings and baseline, the committed features.json and every flag of the command line, on fixture trees (fixture()) and on this repository. |
| [`flowbite-classes.test.mjs`](flowbite-classes.test.mjs) | The Tailwind classes of the flowbite-react components the app imports, without the CLI. |
| [`graph-preset.test.mjs`](graph-preset.test.mjs) | The arrangements views compute from their own centres (src/lib/graph-preset.mjs), and the |
| [`graph-spec.test.mjs`](graph-spec.test.mjs) | The renderer-neutral graph: src/lib/graph-spec.mjs (the GraphSpec built from the public data), scripts/elk-layout.mjs (ELK's positions for every arrangement) and src/lib/graph-layout.mjs (the same, from a page's synchronous build through a worker thread). |
| [`graph-view.test.mjs`](graph-view.test.mjs) | The geometry of a drawn graph (src/lib/graph-view.mjs): the fit, an edge's middle, the edge a click means, and bend points as Cytoscape segments. |
| [`h5bp.test.mjs`](h5bp.test.mjs) | The HTML5 Boilerplate files (src/lib/h5bp.mjs and the app routes that serve them): the web app manifest, the icons, humans.txt and security.txt, all derived from the data and the routes. |
| [`helpers.mjs`](helpers.mjs) | A minimal public-repository tree in a temporary directory, built from this checkout's public data and folder READMEs, for tests that must not depend on the private-side export. |
| [`hop.test.mjs`](hop.test.mjs) | The hop grade of every node (model.mjs hopRanks) and the hop-graded topology (graph-spec.mjs hopGraphSpec): the "grades by hop" view the Topology page is built on. |
| [`ia.test.mjs`](ia.test.mjs) | The information-architecture gates (src/lib/ia.mjs, scripts/ia-gate.mjs): no new stub page and no new unlinked badge, label or heading, each held against a baseline that only shrinks (tests/unit/baselines/). |
| [`install.test.mjs`](install.test.mjs) |  |
| [`leak-gate.test.mjs`](leak-gate.test.mjs) | Address-shaped fixtures are assembled at run time, so this file passes the gate it tests. |
| [`links.test.mjs`](links.test.mjs) | The one link layer (src/lib/links.mjs): a story page by its id, any other route file checked against the route table (exactly while the build renders, by shape in the browser), an entity's file that throws on a miss, one canonical() on the deployment's address, and no component, library or script that writes an internal address by hand, builds an absolute one on PAGES_URL, or reads an entity's .file directly. |
| [`mcp.test.mjs`](mcp.test.mjs) |  |
| [`model.test.mjs`](model.test.mjs) |  |
| [`overview.test.mjs`](overview.test.mjs) | The landing page (components/pages/Overview.tsx) at the edges of the data: the hero's build label and its h1, the three demos with the scenario the data makes most telling, and each demo left out when the data has no such scenario (no single point of failure, no machine away from home, no pipeline), down to no demo at all and nothing measured. |
| [`page-folders.test.mjs`](page-folders.test.mjs) | A page's folder belongs to that page only (CONVENTIONS.md, "Where a page's code lives"): components/pages/<name>/ is imported by <Name>.tsx and by the files in it, never by another page or another page's folder. |
| [`paths.test.mjs`](paths.test.mjs) |  |
| [`private-readme.test.mjs`](private-readme.test.mjs) |  |
| [`readme.test.mjs`](readme.test.mjs) |  |
| [`registry.test.mjs`](registry.test.mjs) | The one registry of the machine-facing surfaces (src/lib/registry.mjs): entity tables, SQL over them in sql.js, the example queries, what-if, the generated tools and their WebMCP shape. |
| [`render.test.mjs`](render.test.mjs) | Every server component, rendered to static markup through every route of the site (the same |
| [`routes.test.mjs`](routes.test.mjs) | The route layer against the data (rule project.every-entity-has-a-page): one page per entity of each kind, counted from the data on its own and proven able to fail (drop one entity and the count check names its kind); the pages at the edges of the data; the head an exported entity page carries; and the host page and the API saying the same thing about every machine (one alertsFor, one measuredOf, in model.mjs). |
| [`serve.test.mjs`](serve.test.mjs) |  |
| [`setup.mjs`](setup.mjs) | After each test the worker's event loop turns once. |
| [`site-static-only.test.mjs`](site-static-only.test.mjs) | Rule project.site-static-only: the site needs no server of ours. |
| [`site.test.mjs`](site.test.mjs) | The site's registry (story pages, groups, route table, canonical addresses, the sidebar's current item), the search ranking and where the build reads its data and commit. |
| [`story-views.test.mjs`](story-views.test.mjs) | The pure parts of the Observability, Decisions, Compare and Install views: the "break a part" timeline, the chart options, the decision records and the installer walk-through. |
| [`ui-layer.test.mjs`](ui-layer.test.mjs) | One UI layer: the Flowbite Pro class lists of a button, a table, a text link and an accordion live in components/ui/ only (Button, ButtonGroup, Table, Link, Accordion, Tone). |
| [`viz-layer.test.mjs`](viz-layer.test.mjs) | One viz layer: a chart, graph or diagram library is imported in components/viz/ only, so the library that draws a view changes in one place (rule project.viz-one-layer). |
| [`webmcp-every-entity.test.mjs`](webmcp-every-entity.test.mjs) | Rule project.webmcp-every-entity: every entity kind of the route table has a tool, and the tools the browser registers with WebMCP, the tools of the stdio MCP server and the entity files of the JSON API are one list, generated from one registry (TOOLS in src/lib/registry.mjs). |
<!-- gen:contents:end -->
