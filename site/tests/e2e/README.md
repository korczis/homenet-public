---
title: e2e
description: Playwright tests of every route in a real browser - the shell, every entity page, charts, tables, search, maximize and Escape.
audience: developers and CI
---

# site/tests/e2e/

Playwright in a real browser, against the static export served under `/homenet-public/`.

- `shell.spec.mjs` covers the shell: every story page loads and marks itself current; the
  overview's numbers come from the data; the theme, the sidebar drawer and its desktop
  collapse, the freshness banner, the viz layer's refusals, the `?max=` deep link and the
  topology graph all work with real clicks, keys and wheels.
- `routes.spec.mjs` walks the site as a reader: from the served index it follows every link of
  every page reached (a visited set under the base path), checks that each page loads and mounts
  its charts and graphs, and requires every route of the served `sitemap.xml` to be reached. It reads every
  entity page as served and checks its canonical address, OpenGraph and JSON-LD, clicks the charts
  through to the page of a mark, filters and sorts a catalogue, and drives the global search from
  the keyboard and the mouse.
- `budget.spec.mjs` holds the first-load byte budget: every story page stays under it (the
  scripts its HTML names), and a page downloads ECharts or Cytoscape.js only when a chart or a
  graph is drawn on it (`FIRST_LOAD_JS`; the gate refused the build that loaded both everywhere).
- `graph-gestures.spec.mjs` moves the graphs with real touches, a mouse, a wheel and keys: one
  finger scrolls the page also from a card, two fingers zoom, a tap chooses once. It also holds
  that a graph loads only near the viewport, that a library that fails is said, and that the
  legend is whole at 375 px.
- `graph-labels.spec.mjs` and `phone-graphs.spec.mjs` read every name and label a graph draws, at
  390, 1024 and 1440 px: at 12 px or more, whole, and nothing over a node, a name or another label.
  The first also holds that every link of a routed graph is painted and none runs behind another node,
  and that each label stays clear whichever node the reader chose.
- `a11y.spec.mjs` runs axe-core (WCAG 2.2 A and AA) on every story page, every catalogue and the
  first entity page of each kind, in the light and the dark theme, once the visuals are drawn.
- `served.setup.mjs` and `served.teardown.mjs` bracket every run (the setup project `served`
  and the teardown project `void`): `revision.txt` is read before the first test, checked against
  `EXPECT_COMMIT` when one is pinned, and read again after the last; a change voids the run.
- `<page>.spec.mjs` holds the tests of one story page, every one of them active: no test is
  parked as `test.fixme`.
- `fixtures.mjs` provides a `page` that fails on any console error and saves the V8 coverage of
  the site's chunks, plus the shared helpers.

Locally, `scripts/e2e-coverage.mjs` then maps that coverage through the shipped source maps.
It refuses any line of a client component that no test ran, and every `v8 ignore` is printed
with its reason. With `BASE_URL` the same tests run against the live site (`yarn
e2e:production`, the `Verify production` job of the pages workflow); with `EXPECT_COMMIT` they
also check the served commit. See [`../../CONVENTIONS.md`](../../CONVENTIONS.md).

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`a11y.spec.mjs`](a11y.spec.mjs) | Accessibility in a real browser, with axe-core against WCAG 2.2 A and AA, in the light and the dark theme: every story page (PAGES), every catalogue and the first entity page of every kind (KINDS and the entity index), all derived from the route layer, and the document with the most code blocks (each a sideways-scrolling region). |
| [`agents.spec.mjs`](agents.spec.mjs) | The agents page (agents.html) and WebMCP in a real browser: the page lists every tool of the one registry (src/lib/registry.mjs TOOLS); its harness calls each tool in the browser and gets the answer the same registry gives in Node; errors reach the reader; the picked tool is in the address. |
| [`budget.spec.mjs`](budget.spec.mjs) | Heavy libraries load on use, in a real browser: every story page (PAGES, the route table's story pages, never a typed list) is opened with its network recorded. |
| [`compare.spec.mjs`](compare.spec.mjs) | How it compares (compare.html) in a real browser: the market filtered by category from the select, the address and a bar, and the page on a phone. |
| [`decisions.spec.mjs`](decisions.spec.mjs) | Decisions (decisions.html) in a real browser: the records as Markdown, the verdicts per round and the explorer of every ADR and consensus round, filtered and deep-linked. |
| [`dns.spec.mjs`](dns.spec.mjs) | DNS (dns.html) in a real browser: the split-horizon simulator answers by view, fails over, names the subnet router, animates the query leg by leg and draws it at once under reduced motion; its scenario lives in the address. |
| [`docs.spec.mjs`](docs.spec.mjs) | Docs (docs.html and docs-<slug>.html) in a real browser: the index derived from the public tree, the sidebar section, one rendered document with its anchors, table of contents, Mermaid diagram and rewritten links, and the search finding words inside the documents. |
| [`ecosystem.spec.mjs`](ecosystem.spec.mjs) | Ecosystem (ecosystem.html) in a real browser: the relation graph around homenet with its relation filter (kept in the address) and clicks, the languages chart, a card per repository, the relation table, and the anonymous count of private projects (rule project.ecosystem-derived). |
| [`entity-pages.spec.mjs`](entity-pages.spec.mjs) | One entity page of every kind in a real browser, picked from the route layer, never typed: each shows every data-derived section its kind composes (at least the stub gate's MIN_DETAIL), mounts its charts and graphs, and the kind's label in its title leads to the kind's catalogue. |
| [`facets.spec.mjs`](facets.spec.mjs) | Facets in a real browser (src/lib/routes.mjs FACETS, COMPOSE.facet): a value that groups entities (a recipe group, a severity) is a link wherever it shows, and its page lists its members, draws how they relate and links back; the glossary is linked in a catalogue's prose. |
| [`fixtures.mjs`](fixtures.mjs) | A `page` that records V8 coverage of the site's own JavaScript chunks (local runs only) and fails the test on any console error or uncaught exception, plus the helpers every spec shares: open a page and wait until it is hydrated, click a graph node, maximize a frame, flip the theme. |
| [`graph-gestures.spec.mjs`](graph-gestures.spec.mjs) | The gestures of the graph component (components/viz/cytoscape/) in a real browser, with real touches: the page keeps one-finger and plain-wheel scrolling, also when a finger starts on a card; two fingers, Ctrl or Cmd + wheel, a mouse drag, the buttons and the keys move the graph; a tap chooses once and a scroll chooses nothing. |
| [`graph-labels.spec.mjs`](graph-labels.spec.mjs) | Every graph as a reader sees it (the catalogues', the entity pages' and the large ones of the story pages), in a real browser at the width of a desktop, a laptop and a phone: each name at 12 px or more, whole, over no other, inside the box and under a round icon, and no label of a link over a node, a name or another label; and no link runs behind a node that is not its end, so each can be followed. |
| [`h5bp.spec.mjs`](h5bp.spec.mjs) | The HTML5 Boilerplate files as a browser meets them: every page head links the manifest, the icons and the theme colours, and each linked file answers with what it claims to be. |
| [`install.spec.mjs`](install.spec.mjs) | Install / join (install.html) in a real browser: the one-liner and its copy button (with the fallback when the clipboard refuses), the steps walked beside the installer lines that do them, and the page on a phone. |
| [`navigation.spec.mjs`](navigation.spec.mjs) | Moving around the site in a real browser: cross-document View Transitions (on by default, off under reduced motion, where a link still simply loads its page); the search on a 390 px phone (the navbar's search button, or "/" on a keyboard, opens the same search); and an unknown address at any depth (/homenet-public/a/b/c), which GitHub Pages answers with 404.html: its <base> makes the shell, the search, the links and the service worker resolve under the base; the SQLite engine served as application/wasm and the worker served from the base. |
| [`network-pages.spec.mjs`](network-pages.spec.mjs) | The detailed pages of links, link kinds, roles and open ports in a real browser: each shows its derived sections (graphs mount, measured bars carry their date), and a linked end or member leads to its own page. |
| [`network.spec.mjs`](network.spec.mjs) | Network (network.html) in a real browser: the topology lab (kind filter, layout, node panel, algoglyph paths lit on the graph) and the what-if (stop a node, cut a link) recomputed in the browser, checked against an independent run of the same Dijkstra from src/lib/model.mjs. |
| [`observability.spec.mjs`](observability.spec.mjs) | Observability (observability.html) in a real browser: the "break a part" simulator (the layered pipeline, what goes silent, the timeline, play and scrub, the hold), every failure at a glance, the alert rules filtered by severity, and the charts of what is watched. |
| [`offline.spec.mjs`](offline.spec.mjs) | The site with no server of ours and no network, in a real browser (rule project.site-static-only): every request a page makes goes to a static file under the base; the service worker (generated by scripts/browser.mjs) saves the build, after which pages and data answer offline, and the SQL engine once the console has been visited; going offline, a second build replacing the first (a new cache, the old one deleted) and files that could not be saved are said. |
| [`overview.spec.mjs`](overview.spec.mjs) | The landing page (index.html) in a real browser: the hero is the page's only h1, with an honest build label and the install line with its copy button; the three demos open their simulators on the scenario they describe; the numbers and the latest measurement come from the data; the "what you can do here" cards and the catalogue map come from the route table; the network preview draws every machine as a card (Cytoscape.js through the viz layer's graph component), fits its box on a desktop and a phone, keeps its layout in the address, maximizes, and opens the Network page focused on a clicked node; the theme survives a reload; a 390 px phone gets one column. |
| [`phone-graphs.spec.mjs`](phone-graphs.spec.mjs) | Every graph is readable the moment it opens, on a 390 px phone and on a 1440 px desktop, in a real browser: each node's name is drawn at 12 px or more, whole, no node overlaps another, and no label of a link covers a node or another label. |
| [`phone.spec.mjs`](phone.spec.mjs) | A phone (390 px) in a real browser: every control of the shell is a 44 px tap target (the navbar buttons, the crumbs, the footer's standalone links) and the dominant text of the page is 16 px, on the landing and on the first machine's page (derived from the data). |
| [`query.spec.mjs`](query.spec.mjs) | The query console (query.html) in a real browser: SQLite compiled to WebAssembly answers SQL over the published entity tables with no server; the answer matches what the same registry gives in Node; the query lives in the address; examples come from the tables; SQLite's own errors and refusals reach the reader; a bar opens its entity; a missing engine is reported. |
| [`routes.spec.mjs`](routes.spec.mjs) | Every route of the site in a real browser, reached as a reader reaches it: a walk that follows the links from the served index loads every page of the sitemap without an error and mounts every component; the charts navigate when clicked; tables filter and sort; the global search works from the keyboard and the mouse; every entity page as served carries its canonical address, OpenGraph and JSON-LD. |
| [`served.setup.mjs`](served.setup.mjs) | The served commit, read before the first test (the Playwright setup project `served` in playwright.config.mjs): revision.txt must name the commit under test (EXPECT_COMMIT, when the production job pins it), and is recorded for served.teardown.mjs, which voids the run when production redeploys before the last test is over. |
| [`served.teardown.mjs`](served.teardown.mjs) | The served commit, read again after the last test (the Playwright teardown project `void` in playwright.config.mjs): when revision.txt names another commit than it did at the start, production redeployed during the run, the tests saw two builds, and the run is void (it fails, whatever the other tests said). |
| [`shell.spec.mjs`](shell.spec.mjs) | The Flowbite Pro shell around every page, in a real browser: every story page loads, marks itself current and carries its title; the sidebar drawer and its desktop collapse, the viz layer's refusals, the maximize deep link and the topology graph work with real clicks, keys and wheels (the overview and the theme are in overview.spec.mjs). |
| [`tooling.spec.mjs`](tooling.spec.mjs) | Tooling (tooling.html) in a real browser: the route finder runs Dijkstra on the chosen endpoints and link kinds, draws the route and its single points of failure on the graph, and picks endpoints from clicks on the graph. |
<!-- gen:contents:end -->
