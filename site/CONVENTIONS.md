---
title: site conventions
description: Where a page's server and client components live, what they take, how they keep state in the URL, maximize, get covered and get an end-to-end test.
audience: developers porting or adding a page of the site
---

# Conventions of the site

The site is a Next.js 16 static export (App Router, React 19, TypeScript, Tailwind CSS 4,
flowbite-react 0.12) on the Flowbite Pro admin shell. Read this before you add or port a page.
The rules here are enforced by `yarn test`, `yarn build`, `yarn e2e` and their coverage gates.

## One route table, one route module

- `src/lib/site.mjs` `routeTable()` lists every exported file. Story pages come from `PAGES`,
  catalogues from `KINDS`, entity pages from `entities()` in `src/lib/routes.mjs`, and
  document pages (`docs-<slug>.html`) from the public tree's Markdown (`readDocs()` in
  `src/lib/docs-source.mjs`). Nothing else lists pages.
- `app/page.tsx` exports `index.html`. `app/[page]/page.tsx` exports every other route as a
  flat `X.html` (`trailingSlash: false`, `dynamicParams = false`).
- `components/pages/resolve.tsx` turns a slug into the page's metadata (title, lead,
  breadcrumb, kind, pager, JSON-LD) and its body. A story page is the component named by its
  id in `STORY`.
- The root layout (`app/layout.tsx`) hosts the chrome: navbar, sidebar, main column and
  footer. A page renders only its header, body and pager (`components/shell/Page.tsx`).

## Where a page's code lives

| What | Where | Kind |
| --- | --- | --- |
| The page body (static markup, every fact) | `components/pages/<Name>.tsx` | server component |
| The page's interactive parts | `components/pages/<name>/<Part>.client.tsx` | client component |
| Shared section components | `components/sections/` | server, with `*.client.tsx` parts |
| The shell | `components/shell/` | server, with `*.client.tsx` parts |
| Pro primitives (card, stat, badge, note, icon, button, button group, table, link, accordion) | `components/ui/` | server, with `*.client.tsx` parts |
| The viz layer (ECharts, the Cytoscape.js graph component, frames, URL state, controls) | `components/viz/` | client utilities |
| Pure model and derivations (Node and browser) | `src/lib/*.mjs` | plain ES modules, no build step |

- One folder per page: `components/pages/network/` belongs to the Network page only. Files
  are never shared between two pages' folders. Something two pages need goes into
  `components/viz/`, `components/sections/` or `src/lib/` (the copy button and the what-if
  model live in `components/sections/`). `tests/unit/page-folders.test.mjs` refuses an import
  into another page's folder; only the route resolver may import every page.
- The name decides the kind. A file that uses state, effects or the DOM ends in
  `.client.tsx` or `.client.ts` and starts with `'use client'` when a server component
  imports it. Every other `.tsx` is a server component.
- One UI layer. The Flowbite Pro class lists of a button (`Button`, `ButtonLink`,
  `ButtonGroup`), a table (`Table`, `Tr`, `Td`, or `DataTable` for one with search and sort), a
  text link (`A`) and an accordion (`AccordionItem`) live in `components/ui/` only.
  `tests/unit/ui-layer.test.mjs` refuses a component elsewhere that writes a Pro focus ring, a
  table tag, the link colour or an accordion button by hand.
- `src/lib/*.mjs` stays plain JavaScript, importable by Node without a build step. The build
  scripts, the README generator and the MCP server use it too.

## Props

- A server page component takes `{ site }`, the `Site` returned by `site()` in `src/data.ts`
  (data, ecosystem, entity index, routes, nav, build stamp). It never reads files itself.
- A client component takes plain serialisable props, derived on the server: names, hrefs,
  numbers, the ECharts options or a GraphSpec. It never imports `src/data.ts` or the JSON
  data: the data reaches the browser only in the page's HTML and RSC payload, which the leak
  gate scans.
- Inline text in a section spec is rich content, never HTML. It is a string, an array, or a
  node: `{ link, text, entity? }`, `{ code }`, `{ b }`, `{ badge, tone }` or `{ up, text }`.
  `components/sections/Rich.tsx` renders it, and every entity link goes through `linkTo()`.
- Every fact is in the static markup. A chart frame carries a screen-reader list of what it
  draws (`sr-only`), so a reader without JavaScript and a crawler see it.
- A view that filters a table renders `DataTable` from its own client component. `rowAttrs`
  in the spec (serialisable) puts `data-*` attributes on each row, `keep(i)` hides the rows the
  view filters out, and `controls` renders the view's parameters above the table (the alert
  rules on Observability, the market on Compare).

## The viz layer

- Heavy libraries load on use. ECharts and Cytoscape.js are never imported statically: the
  layer loads them with `import()` when the first chart of a page mounts, or when a graph comes
  near the viewport, so a page without one does not download them. `tests/e2e/budget.spec.mjs` records the network of a page
  without a chart (neither library, and its JavaScript under the first-load budget) and of
  pages with one (the library loads and the chart mounts). A new heavy library follows the
  same pattern; Mermaid already does (`Mermaid.client.tsx`).
- `components/viz/layer.client.ts`:
  - `ecInit(box)` is the only place that creates an ECharts instance. It refuses a missing or
    hidden box, loads ECharts on first use, adds the palette, the ink, the aria description
    and the motion (850 ms `cubicOut`, off under reduced motion), registers
    `window.__charts[box.id]` and resolves to the chart.
  - Register a new chart type in the `echarts.use([...])` list of `echarts.client.ts`.
- `useEChart(box, build, deps, onClick?)` in `use-echart.client.ts`:
  - mounts a chart, redraws it when the theme or the inputs change;
  - on click, opens the mark's `href` by default.
- `Graph({ id, spec, layouts | layout, marks, on })` in `Graph.client.tsx` is the only way to
  draw a graph (rule `project.viz-one-layer`):
  - the view gives a GraphSpec (`src/lib/graph-spec.mjs`), laid out at build time by ELK
    (`withLayouts`) or by a pure function (`withStar`, `framed`; `src/lib/graph-preset.mjs`), each
    arrangement `wide`, `narrow` and, where a laptop's column needs one, `mid`;
  - it marks nodes and edges by id (`marks`: route, hit, selected, faded, stopped, lost, cut,
    labelled, ...) and hears clicks (`on.node`, `on.edge`, `on.background`); a node stays a link
    to its page, so a Ctrl or middle click opens it;
  - Ctrl + wheel zooms, a plain wheel scrolls the page, and the graph refits when its box
    resizes and redraws with the theme;
  - `window.__graphs[id]` is the renderer-neutral test handle.
- `Frame` in `Frame.client.tsx` wraps every visual. It renders the Pro card, the toolbar
  (title, the view's `controls`, the maximize button) and the box.
  - Maximize fills the viewport and makes the rest inert.
  - Escape restores the frame and returns the focus.
  - `?max=<id>` deep-links a maximized frame.
- `Mermaid` in `Mermaid.client.tsx` draws a diagram source from `src/lib/diagrams.mjs`, and
  draws it again when the theme changes.
- `Select` and `Checkbox` in `Controls.tsx` are controlled Flowbite form controls for a view's
  parameters.

## URL state

A view keeps its parameters in the address, so a configured view is a link.

```tsx
const defaults = { kinds: ALL, layout: 'breadthfirst' };
const [state, set] = useState(defaults);
useEffect(() => set(getState(defaults)), []);         // read once, after hydration
const update = (next) => { set(next); setState(next, defaults); };
```

- `getState(defaults)` and `setState(state, defaults)` come from `url-state.client.ts`.
- `setState` merges its keys into the current query and drops a value equal to its default.
  It never rebuilds the query, so `?max=` and the other views' keys survive.
- Read the URL in an effect, never during render: the static HTML was rendered without a query.
- A graph view that applies the address after hydration sets `data-synced="true"` on its box
  once the graph shows the view (the Network lab, the route finder). `body[data-ready]` can come
  first, so a browser test waits on `#<box>[data-synced="true"]` before it reads the graph.

## Links, registries and the deployment

- **One link layer.** No component, library or script writes an internal address by hand. A
  story page is `pageHref(id, query)`, any other route file `fileHref(file, query)`, an entity
  `linkTo(index, kind, id)` and an entity's bare file `entityFile(index, kind, id)` (it throws
  when the index has no such entity), all from `src/lib/links.mjs`. Absolute addresses come
  from the same module, on the deployment's `PAGES_URL`: `canonical(file)` for a route,
  `pageUrl(id)` for a story page and `siteUrl(path)` for a served file that is not a page.
  `fileHref` checks its file against the route table while the build renders (`src/data.ts`
  publishes the table), so a wrong address fails `next build`. `tests/unit/links.test.mjs`
  refuses, in `components/`, `app/`, `src/`, `scripts/` and `mcp/`, a literal `X.html` (outside
  the registries that declare routes), an address built on `PAGES_URL` (outside `deploy.mjs` and
  `links.mjs`) and a direct read of an entity's `.file` (outside `links.mjs` and `routes.mjs`).
- **One page registry.** `PAGES` in `src/lib/site.mjs` is the only list of story pages: its
  `id` names the component in `STORY` (`components/pages/resolve.tsx`) and the icon
  (`components/ui/Icon.tsx`); `group` places it in the sidebar (`GROUPS` is derived);
  `header: false` leaves out the page header for a page whose hero is its h1. A unit test
  refuses an id without a component, an icon or a group, and `resolve()` names the missing one.
- **One kind registry.** `KINDS` in `src/lib/routes.mjs` gives each kind its catalogue, icon,
  lead and schema.org type; a new kind gets its pages, catalogue, tool, API file and SQL table.
- **One tool registry.** `TOOLS` in `src/lib/registry.mjs` is the only place a tool is
  declared; `src/lib/api.mjs` assembles the API files and `llms.txt` from it.
- **One API path table.** `FILES` in `src/lib/api.mjs` is the only list of the API's paths: an
  entry writes its files and gives its OpenAPI path and its `llms.txt` line. A new file is a new
  entry (its schema goes into `schemas()`); nothing else lists it.
- **One deployment configuration.** `src/lib/deploy.mjs` holds the repository, the Pages
  address, the base path, raw files and the published data. `next.config.mjs` checks that they
  agree before every build.
- **Every page is fully interactive.** No page keeps a part to port, and no end-to-end test is
  parked as `test.fixme`. The vanilla implementation the pages replaced is in git
  (`git show 9e346f8:site/src/client/pages/<name>.mjs`).

## Browser-only features

The site has no server of ours (rule `project.site-static-only`). A feature that computes runs in
the browser, from files under the base:

- Fetch only relative paths (`fetch('data/x.json')`). A page is a flat `X.html`, so a relative
  path resolves under `/homenet-public/`. A fetch of a variable is listed in `RELATIVE` in
  `tests/unit/site-static-only.test.mjs` with the reason it is relative.
- A heavier engine is a static asset copied into the export (`scripts/browser.mjs` puts sql.js
  under `vendor/sqljs/`) and loaded on first use (`components/webmcp/sql.client.ts`).
- A tool for agents is never typed into a page: add it to `TOOLS` in `src/lib/registry.mjs`, or a
  kind to `KINDS`, and the stdio MCP server, `llms.txt`, the API, the agents page and WebMCP
  all get it (rule `project.webmcp-every-entity`).
- The browser tests block service workers (`playwright.config.mjs`), so `page.route()` sees
  every request; `tests/e2e/offline.spec.mjs` allows them to test the worker.
- The service worker (`scripts/browser.mjs`, strategies in `components/offline/README.md`) is
  one cache per build. A new static file is precached by being in the export; a heavy one that
  only one page needs goes into its `LAZY` list and is saved on that page's first visit.
- GitHub Pages answers an unknown address at any depth with `404.html`. The root layout's first
  head script (`DEPTH`) gives exactly such a page `<base href="/homenet-public/">`, so its
  relative links, fetches, worker and engine resolve under the base; a real page is a flat
  `X.html` and carries no `<base>`, so `#fragment` links stay on the page.
- Moving between pages uses cross-document View Transitions (`app/globals.css`, off under
  reduced motion); a navigation needs nothing of a page.
- Every toolbar select is `Select` from `components/viz/Controls.tsx`; never a raw `<select>`.

## Coverage

- `yarn test` covers 100 % of the lines, functions and statements of `src/`, `scripts/`,
  `mcp/`, `app/` and every non-client file under `components/`.
  - Server components are rendered through every route by `tests/unit/render.test.mjs` with
    `react-dom/server`.
  - Add an edge case of the data to its "story pages at the edges of the data" block.
- `yarn e2e` runs Playwright against the export served under `/homenet-public/`, then
  `scripts/e2e-coverage.mjs`:
  - It maps the V8 coverage of the shipped chunks through their source maps.
  - It gates 100 % of the lines of every `*.client.ts(x)`, whether shipped or not. A client
    file no test loaded counts as 0 %.
  - It gates every other first-party source the browser ran on browser plus unit coverage.
  - Run `yarn test` first; the gate reads `coverage/unit/coverage-final.json`.
- An exemption is a `/* v8 ignore next -- <reason> */` (or `start` / `stop`) comment. The gate
  prints each one with its reason on every run, and refuses one without a reason.

## Adding an end-to-end test

1. Put a page's tests in `tests/e2e/<name>.spec.mjs`. Shell-wide behaviour goes in
   `shell.spec.mjs`; the route walk, sections, search and tables go in `routes.spec.mjs`.
2. Import `test`, `expect` and the helpers from `./fixtures.mjs`:
   - `open` (navigate and wait for hydration, saving coverage first) and `reload`;
   - `clickNode`, `point`, `maximizeAndEscape`, `toggleTheme` and `query`;
   - `data` and `eco`.
   The fixture fails a test on any console error; annotate `expect-errors` when one is meant.
3. Wait on conditions (`expect.poll`, `waitForFunction`), never a fixed delay.
   `body[data-ready="true"]` means hydrated, and `window.__charts` and `window.__graphs` hold
   the instances.
4. Call `save(page)` before an action that navigates, so the page's coverage is kept.
5. Run `yarn build && yarn e2e`. The gate names every line no test ran. The export is served on
   port 4173; `E2E_PORT=<port>` moves it when another worktree's suite holds that port.
