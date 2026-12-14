---
title: site
description: The public site and README generator, derived from public/homenet.json and public/ecosystem.json.
audience: developers who want to build, test or change the site
---

# site/

The public site of homenet and the generator of the root README. Everything is computed from
`../public/*.json`.

The site is a Next.js 16 static export served by GitHub Pages under `/homenet-public/`. It uses
the App Router, React 19, TypeScript, Tailwind CSS 4 and flowbite-react 0.12, on the Flowbite
Pro admin shell. ECharts draws the charts, Cytoscape.js the graphs and Mermaid the diagrams.
Every route is exported as the same flat `X.html` the earlier site had. Read
[`CONVENTIONS.md`](CONVENTIONS.md) before you add or port a page.

## Every entity has its own page

This is rule `project.every-entity-has-a-page`.

- `src/lib/routes.mjs` derives every entity from the data: machines, virtual nodes, links,
  link kinds, roles, services, alert rules, decisions, consensus rounds, compared tools,
  repositories and open ports.
- For each one it derives the route, the breadcrumbs, the previous and next, the catalogue
  row, the search entry and the page sections. `src/lib/site.mjs` turns them into the route
  table.
- `app/[page]/page.tsx` exports every route from that table.
- `components/sections/` renders the sections. Facts, stats, badges and actions are server
  components. The ego graph, hop charts, bars and the tables with search and sort are client
  components.
- Every mention of an entity on any page links to it through `linkTo()`.

## The related projects, scanned

This is rule `project.ecosystem-derived`. `scripts/ecosystem.mjs --scan ~/dev` (`yarn
ecosystem:scan`, on the owner's machine only) finds the owner's public repositories in the
workspace: worktree folders and client work are skipped, an anonymous `git ls-remote` and the
GitHub or GitLab public listing must both see a repository, and a private one is only counted.
Relations come from evidence in the repositories: `supervised by` (a tracked
`.ai/manifest.yaml`), `uses` (a dependency manifest names the other one), `links to` (a file
names its public address), plus the reviewed `public/relations.json`. The daily refresh in the
public repository keeps the scanned set and updates only the forges' facts. The Ecosystem page
draws the result; every repository has its own page with its relations both ways.

## The documentation, as pages

Every Markdown file the public repository publishes is a page: `docs.html` lists them and
`docs-<slug>.html` renders one at build time (`src/lib/docs.mjs`, the files listed by
`src/lib/docs-source.mjs`). Headings are anchored, each page has its table of contents, Mermaid
blocks are drawn in the browser, a link between documents stays on the site and a link to any
other public file opens it on GitHub. The sidebar lists every document and the search covers
their text. `tests/unit/docs.test.mjs` runs a real export and proves the pages identical from
both trees, so nothing the public repository does not publish is rendered.

## What the build writes besides the pages

`scripts/build.mjs` completes the export, from the same data:

- `sitemap.xml`, `robots.txt` and the search index `data/search.json`;
- canonical, OpenGraph and JSON-LD in every page (it refuses an export whose page lacks one);
- a static JSON API under `api/` (`src/lib/api.mjs`, written by `scripts/api.mjs`), with
  `api/openapi.json` (OpenAPI 3.1, which every file is checked against before it is written);
- `llms.txt` for AI agents, and `revision.txt` with the commit the build is made from;
- `sw.js`, the offline service worker, written last from the export's file list.

[`mcp/`](mcp/) answers the same questions over MCP. The Measured page shows what
`just measure` saw from the core (nmap, traceroute, fping, uname).

Where the site is deployed lives in one module, `src/lib/deploy.mjs`: the repository, the Pages
address and base path, raw files and the published data. `next.config.mjs` checks that they
agree, so a moved site with a stale base path fails the build.

The browser source maps ship (`productionBrowserSourceMaps` in `next.config.mjs`) on purpose.
The tested build is the deployed build: `scripts/e2e-coverage.mjs` maps the Playwright coverage
of the exported chunks back to the source files through those maps, and a second build without
them would be a build no test ran. They reveal nothing new: the sources are public in this
repository already.

## No server of ours

This is rule `project.site-static-only`. Everything interactive runs in the reader's browser
from static files:

- **SQL** (`query.html`): sql.js, SQLite compiled to WebAssembly, answers queries over one table
  per entity kind (`api/entities/<table>.json`). `scripts/browser.mjs` copies the engine into
  `public/vendor/sqljs/` before every build (`prebuild`), so the export serves it itself.
  DuckDB-WASM was the first choice; its WebAssembly module is about 30 MB per variant against
  well under 1 MB for SQLite, out of proportion to tables of tens of rows and to an offline copy.
- **WebMCP** (`agents.html`): where the browser offers `navigator.modelContext`, every page
  registers the site's tools with it (`components/webmcp/`). This is rule
  `project.webmcp-every-entity`. `TOOLS` in `src/lib/registry.mjs` is the one place a tool is
  declared: the tools over the views of `src/lib/views.mjs`, one derived tool per entity kind,
  `query` and `what_if`. The WebMCP tools, the stdio MCP server, `llms.txt`, the API and Agents
  pages all read that list (`src/lib/api.mjs` only assembles the files from it). To add a tool,
  add one entry to `TOOLS` (the comment above it says what an entry holds); to add an entity
  kind, add it to `KINDS` in `src/lib/routes.mjs` and its tool is derived. The agents page calls
  each tool in the page.
- **Offline**: `scripts/build.mjs` ends by writing `sw.js`, a service worker that precaches
  every page, chunk and data file of the build from the export's own file list
  (`components/offline/` registers it and says when the reader is offline or a newer build
  took over).
- **Try it** (`api.html`): any endpoint, fetched from the site itself.

| Folder | What it holds |
| --- | --- |
| [`app/`](app/) | the Next.js routes: the root layout with the shell, the index and every other route |
| [`components/`](components/) | the shell, the page bodies, the data-driven sections, the Pro primitives and the viz layer |
| [`src/`](src/) | the shared model, the route table and the build-time data loader |
| [`scripts/`](scripts/) | build, README and figures, leak gate, coverage gate, ecosystem refresh, export, serve |
| [`tests/`](tests/) | unit tests (Vitest) and end-to-end tests (Playwright) |
| [`mcp/`](mcp/) | the stdio MCP server over the public data |

| Command | Does |
| --- | --- |
| `yarn dev` | the site at `http://localhost:3000/homenet-public/` with hot reload |
| `yarn build` | `next build` exports `out/`, then `scripts/build.mjs` adds the API, data and sitemap |
| `yarn readme` / `yarn readme:check` | writes or checks `../README.md` and `../docs/figures/` |
| `yarn ecosystem:scan` | derives `../public/ecosystem.json` from a scan of `~/dev` (the owner's machine only) |
| `yarn ecosystem` / `yarn ecosystem:check` | refreshes the snapshot's forge facts, or checks it offline |
| `yarn leak` | public leak gate over `out/` |
| `yarn mcp` | runs the stdio MCP server (`claude mcp add homenet -- node site/mcp/server.mjs` registers it) |
| `yarn typecheck` | `tsc --noEmit` |
| `yarn test` | unit tests: 100 % line coverage of `src/`, `scripts/`, `mcp/`, `app/` and every server component |
| `yarn e2e` | Playwright over the export served under `/homenet-public/`; 100 % line coverage of every client component (run `yarn test` first) |
| `yarn verify` | all of the above in CI order |

`yarn readme` refuses to run inside the private repository. There,
`node scripts/export-tree.mjs --out DIR` writes the public tree. It runs only in the private
repository and is not exported.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`app/`](app/README.md) | The Next.js routes: the root layout with the Flowbite Pro shell, the index, every other route as a flat X.html, and the 404 page. |
| [`components/`](components/README.md) | The React components of the site: the shell, the page bodies, the data-driven sections, the Pro primitives and the viz layer. |
| [`mcp/`](mcp/README.md) | A stdio MCP server that answers questions about homenet from the public data. |
| [`scripts/`](scripts/README.md) | Build, README and figures, leak gate, ecosystem refresh, public export, local server and production wait. |
| [`src/`](src/README.md) | The site's source outside the app: the shared model and route table, and the build-time data loader. |
| [`tests/`](tests/README.md) | Unit tests for the scripts and the model, and end-to-end tests in a real browser. |
| [`.gitignore`](.gitignore) | What git leaves untracked here. |
| [`.node-version`](.node-version) | The Node.js version every job and machine builds with. |
| [`CONVENTIONS.md`](CONVENTIONS.md) | Where a page's server and client components live, what they take, how they keep state in the URL, maximize, get covered and get an end-to-end test. |
| [`next.config.mjs`](next.config.mjs) | Next.js static export served by GitHub Pages under /homenet-public/: every route is written as the flat X.html file the vanilla site had (trailingSlash false), and the browser source maps ship so that the Playwright coverage maps back to the source files (scripts/e2e-coverage.mjs). |
| [`package.json`](package.json) | The public site and README of homenet, derived from public/homenet.json |
| [`playwright.config.mjs`](playwright.config.mjs) | End-to-end tests in a real browser. |
| [`postcss.config.mjs`](postcss.config.mjs) | Tailwind CSS 4 through PostCSS, as Next.js runs it. |
| [`tsconfig.json`](tsconfig.json) | TypeScript settings of the site: strict, bundler resolution, React JSX. |
| [`vitest.config.mjs`](vitest.config.mjs) | Unit tests: the shared model and route layer, the build and gate scripts, the MCP server, and every server component rendered through every route (react-dom/server). |
| [`yarn.lock`](yarn.lock) | The exact versions of every Node.js dependency, written by yarn. |
<!-- gen:contents:end -->
