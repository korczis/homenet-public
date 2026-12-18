---
title: components
description: "The React components of the site: the shell, the page bodies, the data-driven sections, the Pro primitives and the viz layer."
audience: developers adding or porting a page
---

# components/

A file named `*.client.tsx` or `*.client.ts` runs in the browser and is gated by the
Playwright suite. Every other file is a server component (or a pure helper), rendered at build
time and gated by the unit suite. See [`../CONVENTIONS.md`](../CONVENTIONS.md).

| Folder | What it holds |
| --- | --- |
| [`shell/`](shell/) | navbar with search and theme, sidebar drawer, page header, pager, footer, freshness banner |
| [`pages/`](pages/) | one body per story page, the catalogue and entity pages, and the route resolver |
| [`sections/`](sections/) | the data-driven sections an entity page is composed of |
| [`ui/`](ui/) | Flowbite Pro primitives: card, stat, badge, note, icon |
| [`viz/`](viz/) | the viz layer: ECharts, Cytoscape, the maximizable frame, URL state, Mermaid, controls |

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`offline/`](offline/README.md) | The offline service worker's registration and its notes to the reader. |
| [`pages/`](pages/README.md) | One body per story page, the catalogue and entity pages, and the resolver that maps a slug to its metadata and body. |
| [`sections/`](sections/README.md) | The data-driven sections an entity page is composed of: facts, stats, badges, actions, tables, the ego graph, hop charts and bars. |
| [`shell/`](shell/README.md) | The Flowbite Pro admin shell: navbar with search and theme toggle, sidebar drawer, page header with breadcrumb, pager, footer and freshness banner. |
| [`ui/`](ui/README.md) | Flowbite Pro primitives: card, grid, stat card, badge, note, button, button group, table, link, accordion and the icon set. |
| [`viz/`](viz/README.md) | The viz layer: the one door to ECharts, the one graph component (React Flow, laid out by ELK at build time), the Cytoscape hook of the views not yet moved, the maximizable frame, URL state, Mermaid and the form controls of a view. |
| [`webmcp/`](webmcp/README.md) | The browser side of the one tool registry - WebMCP registration, the in-page tool runtime and the self-hosted SQLite engine. |
<!-- gen:contents:end -->
