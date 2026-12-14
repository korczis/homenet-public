---
title: site
description: The public site and README generator, derived from public/homenet.json and public/ecosystem.json.
audience: developers who want to build, test or change the site
---

# site/

A static site built on Flowbite (Tailwind) with Cytoscape.js, Apache ECharts, p5.js, Mermaid and
marked, and the generator of the root README. Everything is computed from `../public/*.json`.

Every entity of the data has its own page (rule `project.every-entity-has-a-page`):
`src/lib/routes.mjs` derives the entities (machines, virtual nodes, links, link kinds, roles,
services, alert rules, decisions, consensus rounds, compared tools, repositories and open
ports), their routes, breadcrumbs, previous and next, catalogues and search index, and composes
each page from data-driven components (`src/lib/components.mjs` renders them,
`src/client/components.mjs` mounts the interactive ones: the ego graph, hop charts, bars and
Flowbite Pro tables with search and sort). The story pages link every mention through
`linkTo()`; the build writes `sitemap.xml`, `robots.txt`, `data/search.json`, canonical,
OpenGraph and JSON-LD for every page, the JSON API with its OpenAPI document and `llms.txt`
(`src/lib/api.mjs`), and the Measured page shows what `just measure` saw from the core
(nmap, traceroute, fping, uname). `mcp/server.mjs` answers the same questions over MCP.

Next to the pages the build writes the machine-readable surfaces from the same data
(`src/lib/api.mjs`, written by `scripts/api.mjs`): a static JSON API under `api/` (health with
the served commit, hosts and one file per host, links, paths, alerts, decisions, and measurements
when the data has them), `api/openapi.json` (OpenAPI 3.1) that every one of those files is
checked against before it is written, and `llms.txt` for AI agents. [`mcp/`](mcp/) answers the
same questions over MCP.

| Folder | What it holds |
| --- | --- |
| [`src/`](src/) | page model, page bodies, client modules, styles |
| [`scripts/`](scripts/) | build, README and figures, leak gate, ecosystem refresh, export, serve |
| [`tests/`](tests/) | unit tests (Vitest) and end-to-end tests (Playwright) |
| [`mcp/`](mcp/) | the stdio MCP server over the public data |

| Command | Does |
| --- | --- |
| `yarn build` | renders `dist/` (pages, data copy, client modules, vendor bundles, CSS) |
| `yarn readme` / `yarn readme:check` | writes or checks `../README.md` and `../docs/figures/` |
| `yarn ecosystem` / `yarn ecosystem:check` | refreshes or checks `../public/ecosystem.json` |
| `yarn leak` | public leak gate over `dist/` |
| `yarn mcp` | runs the stdio MCP server (`claude mcp add homenet -- node site/mcp/server.mjs` registers it) |
| `yarn test` | unit tests, 100% line coverage of `src/lib/`, `scripts/` and `mcp/` |
| `yarn e2e` | Playwright over every page; 100% line coverage of every module the build serves (run `yarn test` first) |
| `yarn verify` | all of the above in CI order |

`yarn readme` refuses to run inside the private repository; there,
`node scripts/export-tree.mjs --out DIR` writes the public tree; it runs only in the private repository and is not exported.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`mcp/`](mcp/README.md) | A stdio MCP server that answers questions about homenet from the public data. |
| [`scripts/`](scripts/README.md) | Build, README and figures, leak gate, ecosystem refresh, public export, local server and production wait. |
| [`src/`](src/README.md) | The site's source - the shared data model, server-rendered page bodies, browser modules and styles. |
| [`tests/`](tests/README.md) | Unit tests for the scripts and the model, and end-to-end tests in a real browser. |
| [`.gitignore`](.gitignore) | What git leaves untracked here. |
| [`.node-version`](.node-version) | The Node.js version every job and machine builds with. |
| [`package.json`](package.json) | The public site and README of homenet, derived from public/homenet.json |
| [`playwright.config.mjs`](playwright.config.mjs) | End-to-end tests in a real browser. |
| [`tailwind.config.cjs`](tailwind.config.cjs) | Tailwind 3 + Flowbite 2 (the Pro admin dashboard's pairing); primary is Tailwind blue, as in the Pro theme. |
| [`vitest.config.mjs`](vitest.config.mjs) | Unit tests for the build scripts and the shared model; every line they add is run. |
| [`yarn.lock`](yarn.lock) | The exact versions of every Node.js dependency, written by yarn. |
<!-- gen:contents:end -->
