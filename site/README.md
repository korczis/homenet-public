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
Pro admin shell. ECharts draws the charts, Cytoscape.js the graphs (laid out by ELK at build time) and Mermaid the diagrams.
Every route is exported as the same flat `X.html` the earlier site had. Read
[`CONVENTIONS.md`](CONVENTIONS.md) before you add or port a page.

## Every entity has its own page

This is rule `project.every-entity-has-a-page`.

- `src/lib/routes.mjs` derives every entity from the data: machines, virtual nodes, links,
  link kinds, roles, services, alert rules, blackbox probes, watchdogs, DNS views, decisions,
  consensus rounds, compared tools, repositories, open ports, glossary terms, rules, recipes,
  facets and documents. `KINDS` is the list; the Overview's count of kinds, the sidebar, the
  catalogues, the search, the API and the WebMCP tools all read it.
- Facets come from one declaration list, `FACETS`. Each entry names a field that groups the
  entities of a kind, such as a recipe's group, a rule's class, source or tags, an alert's group
  or severity, a probe's kind, a tool's category, a repository's language, topics or forge, or a
  machine's operating system, attachment or architecture. Every value the data holds becomes a
  facet page built from one template: stats, its members, how they relate, what else they share,
  every value of the facet and the glossary terms they use. Every cell, fact and badge that shows
  the value links to that page through `facetLink`. A catalogue's prose columns link the glossary
  at a term's first mention in the cell.
- For each one it derives the route, the breadcrumbs, the previous and next, the catalogue
  row, the search entry and the page sections. `src/lib/site.mjs` turns them into the route
  table.
- `app/[page]/page.tsx` exports every route from that table.
- `components/sections/` renders the sections. Facts, stats, badges and actions are server
  components. The hop charts, bars and the tables with search and sort are client components,
  and the graphs are GraphSpecs built on the server for the viz layer's graph component.
- Every mention of an entity on any page links to it through `linkTo()`.
- Two gates hold the information architecture (`src/lib/ia.mjs`, `scripts/ia-gate.mjs`, run by
  `yarn ia:check` at the end of `verify:build`):
  - **No stub page.** Each page shows at least three non-empty, data-derived sections (facts,
    stats, badges, tables, graphs, charts; actions do not count).
  - **Every name is a link.** A badge, label (`dt`, `th`, `td`, `span`, a stat's label) or
    `h2`/`h3` heading whose whole text names an entity or a collection is a link.
  - Each gate is held against a baseline in `tests/unit/baselines/` (`stub-pages.json`,
    `unlinked-mentions.json`) that only shrinks: a new finding is refused, and so is an entry
    that is no longer found. `node scripts/ia-gate.mjs --write-baseline` rewrites both lists
    after a slice that fixes some.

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

Every Markdown file the public repository publishes is a page, and an entity of the kind
`doc`: `docs.html` tells the story, `documents.html` is the catalogue of the kind, and
`docs-<slug>.html` renders one at build time (`src/lib/docs.mjs`, the files listed by
`src/lib/docs-source.mjs`). Headings are anchored, each page has its table of contents, Mermaid
blocks are drawn in the browser, a link between documents stays on the site and a link to any
other public file opens it on GitHub. The sidebar lists every document and the search covers
their text. The build writes their index to `data/docs.json`, which the WebMCP runtime fetches
and the MCP server reads (or `HOMENET_DOCS`), so the `documents` tool and the `documents` table
of the SQL console answer the same everywhere. `tests/unit/docs.test.mjs` runs a real export and proves the pages identical from
both trees, so nothing the public repository does not publish is rendered.

## What the site does, and the matrix that proves it

The reader drives every view; its state is in the address, and a chart or graph maximizes and
Escape restores it.

- **Network what-if** (`network.html`): stop a machine or cut a link on the topology and the
  table recomputes every machine's cheapest path to the internet and to DNS.
- **DNS simulator** (`dns.html`): ask a name from a machine and follow the question through its
  DNS view to the resolver that answers; every view and resolver has its page.
- **Observability simulator** (`observability.html`): play a failure through the blackbox
  probes, the alert rules and the watchdogs on a timeline.
- **Route finder** (`tooling.html`): the cheapest route between two machines over the link
  kinds the reader allows.
- **SQL console** (`query.html`): every entity table in SQLite compiled to WebAssembly.
- **WebMCP** (`agents.html`): every tool of the registry, registered for an agent in the
  browser and callable in the page; the same tools answer over the MCP server (`mcp/`).
- **Offline**: the service worker keeps the site and its data, and a newer build is announced.
- **Install** (`install.html`): the installer, served as `install.sh`, step by step.

Each of these, and the documents, the ecosystem, the page per entity and the API, is a feature
of `../.ai/repo/features/` (schema `feature/v1`): a record names what the feature is made of (its
page, words, tests, views, tools and API files) and gives a reason for a column that does not
apply. `scripts/features.mjs` judges the existence matrix from those and the build (tested,
documented, enforced, on the landing, deployed and checked, explained in the UI, interactive,
API and MCP), writes `features.json` and renders it on `features.html`. `--check` (in `yarn
verify`) refuses a new gap, a stale `features.json` and a baseline (`features-baseline.json`)
that grew; `--shrink` writes the smaller baseline once a gap is paid, and `--self-test` proves
the gate refuses a planted gap. This is rule `project.capability-exists-on-every-surface`.

## What the build writes besides the pages

`scripts/build.mjs` completes the export, from the same data:

- `sitemap.xml`, `robots.txt` and the search index `data/search.json`;
- canonical, OpenGraph and JSON-LD in every page (it refuses an export whose page lacks one);
- a static JSON API under `api/` (`src/lib/api.mjs`, written by `scripts/api.mjs`), with
  `api/openapi.json` (OpenAPI 3.1, which every file is checked against before it is written).
  `FILES` in `src/lib/api.mjs` is the one table of its paths: each entry writes its files and
  gives its OpenAPI path and its `llms.txt` line, so no file is published without both
  (`tests/unit/api.test.mjs` compares the three);
- `api/project.json` for a fleet hub: the name, the site, the public repository, the trunk, the
  revision, the production check (`Verify production`), the summary, the stack (from
  `package.json`) and, per kind of entity, its count, catalogue page and API file;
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
| `yarn ia:check` | the information-architecture gates over `out/`: no new stub page, no new unlinked name (baselines in `tests/unit/baselines/`) |
| `yarn verify` | the one gate, run by CI as is: `verify:build` (snapshot check, build, `ia:check`), `verify:public` (README check, generic leak gate over the repository) and `verify:tests` (typecheck, `yarn test`, `yarn e2e`) |
| `yarn e2e:production` | the Playwright suite against a served site: needs `BASE_URL`, and `EXPECT_COMMIT` to pin the commit (the `Verify production` job) |

`just site-test` in the private repository runs `verify:build` and `verify:tests`: there
`readme:check` refuses to run and the leak gate would read the private tree, so the export runs
both gates on the exact public tree instead.

`yarn readme` refuses to run inside the private repository. There,
`node scripts/export-tree.mjs --out DIR` writes the public tree. It runs only in the private
repository and is not exported.

## Deploy and the production check

`.github/workflows/pages.yml` runs on every push to `main` and on dispatch: `Build and test`
(`yarn verify`), `Deploy` (GitHub Pages), then `Verify production`, which waits until
`revision.txt` names the commit and runs `yarn e2e:production` against the live site. The daily
`refresh.yml` pushes its commit and then dispatches `pages.yml` on `main`, so every deploy run
sits on the commit it serves. Nothing needs `Verify production`; the fleet hub reads it: the newest
run of the commit that `revision.txt` names must have that job green (its name is `VERIFY_JOB` in
`src/lib/deploy.mjs`).

The production suite reads like a reader. The setup project `served` reads `revision.txt` before
the first test and the teardown project `void` reads it after the last; a change means production
redeployed during the run, and the run fails as void. `tests/e2e/routes.spec.mjs` walks the links
from the served index (a visited set under the base path) and requires every route of the served
`sitemap.xml` to be reached; `navigation.spec.mjs` checks the deep 404 with its `<base>`, the
worker's scope and script, and the engine served as `application/wasm`. Rerun a red or void check
with `just public-verify` (private repository) or `gh run rerun <run-id> --job <job-id>`;
[`../docs/publishing.md`](../docs/publishing.md) has the whole path.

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
| [`features-baseline.json`](features-baseline.json) | The gaps of the feature existence matrix (scripts/features.mjs) its gate tolerates, as feature: [columns]. The list only shrinks: write it with --shrink, never by hand. |
| [`features.json`](features.json) | The feature existence matrix of homenet, judged by site/scripts/features.mjs from the feature registry (.ai/repo/features/), the tests, the documents, the rules, the build and the registries of the API and MCP tools. Do not edit: run yarn features. |
| [`next.config.mjs`](next.config.mjs) | Next.js static export served by GitHub Pages under /homenet-public/: every route is written as the flat X.html file the vanilla site had (trailingSlash false), and the browser source maps ship so that the Playwright coverage maps back to the source files (scripts/e2e-coverage.mjs). |
| [`package.json`](package.json) | The public site and README of homenet, derived from public/homenet.json |
| [`playwright.config.mjs`](playwright.config.mjs) | End-to-end tests in a real browser. |
| [`postcss.config.mjs`](postcss.config.mjs) | Tailwind CSS 4 through PostCSS, as Next.js runs it. |
| [`tsconfig.json`](tsconfig.json) | TypeScript settings of the site: strict, bundler resolution, React JSX. |
| [`vitest.config.mjs`](vitest.config.mjs) | Unit tests: the shared model and route layer, the build and gate scripts, the MCP server, and every server component rendered through every route (react-dom/server). |
| [`yarn.lock`](yarn.lock) | The exact versions of every Node.js dependency, written by yarn. |
<!-- gen:contents:end -->
