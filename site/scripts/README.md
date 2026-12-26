---
title: scripts
description: Build, README and figures, leak gate, ecosystem refresh, public export, local server and production wait.
audience: developers and CI
---

# site/scripts/

| Script | Does | Exit codes |
| --- | --- | --- |
| `build.mjs` | completes the Next.js export in `out/`: API, `llms.txt`, sitemap, robots, data, installer, revision; refuses an export that lacks a page of the route table | 0, 1 missing page |
| `api.mjs` | `writeApi()`: writes `api/*.json`, `api/openapi.json` and `llms.txt` into the build output after checking every file against the OpenAPI document (module) | - |
| `readme.mjs` | writes or `--check`s the root README and `docs/figures/` | 0, 1 stale, 2 private repo |
| `figures.mjs` | ECharts SSR charts and graph figures at ELK's positions (module) | - |
| `leak-gate.mjs` | generic gate: refuses IPv4, IPv6 and MAC literals in files (the private words are checked only on the private side) | 0, 1 leak, 2 usage |
| `ecosystem.mjs` | `--scan DIR` derives `public/ecosystem.json` from the owner's workspace (public repositories only, private ones counted); without it refreshes the forge facts of the committed snapshot; `--check` validates it offline | 0, 1 problems, 2 no snapshot |
| `export-tree.mjs` | writes the public tree from the private repository (kept there; not part of the public tree) | 0, 2 refused |
| `serve.mjs` | serves `out/` under `/homenet-public/` | - |
| `served.mjs` | waits, bounded, until production serves a commit | 0, 10 behind, 12 unknown |
| `e2e-coverage.mjs` | maps the Playwright V8 coverage of the shipped chunks through their source maps and gates every client component at 100 % of lines | 0, 1 below |
| `flowbite-classes.mjs` | writes the Tailwind classes of the flowbite-react components the app imports (`.flowbite-react/class-list.json`) | 0 |

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`api.mjs`](api.mjs) | Write the static JSON API (api/*.json, api/openapi.json) and llms.txt into the build output. |
| [`bilingual-gate.mjs`](bilingual-gate.mjs) | The bilingual gate (src/lib/bilingual.mjs) over the built export: every page's main content is |
| [`browser.mjs`](browser.mjs) | The files that let the site work in the browser alone, with no server of ours (rule project.site-static-only). |
| [`build.mjs`](build.mjs) | Complete the Next.js static export in site/out/ with everything that is not a page: the JSON |
| [`e2e-coverage.mjs`](e2e-coverage.mjs) | Gate the site's own browser code on line coverage from the Playwright suite. |
| [`ecosystem.mjs`](ecosystem.mjs) | Derive public/ecosystem.json: homenet among the owner's related public repositories, found by scanning the workspace on the owner's Mac (rule project.ecosystem-derived). |
| [`elk-layout.mjs`](elk-layout.mjs) | Where every node of a GraphSpec (src/lib/graph-spec.mjs) stands, computed by ELK at build time, so the browser downloads no layout engine: the positions ship with the page. |
| [`elk-worker.mjs`](elk-worker.mjs) | The worker thread src/lib/graph-layout.mjs asks for layouts: a GraphSpec as JSON in, its layouts (or what went wrong) out, then the waiting thread is woken. |
| [`features.mjs`](features.mjs) | The feature existence matrix and its gate (fleet rule fleet.capability-exists-on-every-surface, project rule project.capability-exists-on-every-surface). |
| [`figures.mjs`](figures.mjs) | Figures for the public README, rendered at build time from the public data: ECharts server-side rendering (SVG) for charts; graphs are placed by the site's own layouts (ELK for the topology, the rings of ringLayout for the ecosystem) and drawn as plain SVG. |
| [`flowbite-classes.mjs`](flowbite-classes.mjs) | Write .flowbite-react/class-list.json: the Tailwind classes of exactly the flowbite-react components the app imports, which app/globals.css hands to Tailwind with @source. |
| [`h5bp.mjs`](h5bp.mjs) | Write the HTML5 Boilerplate files into the export, after `next build` and scripts/build.mjs (`yarn build`): manifest.webmanifest, icon.svg, icon.png and apple-touch-icon.png (next/og draws the mark), humans.txt and .well-known/security.txt, all from src/lib/h5bp.mjs. |
| [`ia-gate.mjs`](ia-gate.mjs) | The information-architecture gate (src/lib/ia.mjs) over the data and the built export: no new stub page (fewer than MIN_DETAIL data-derived sections) and no new badge, label or heading that names an entity or a collection without linking to it. |
| [`leak-gate.mjs`](leak-gate.mjs) | Generic public leak gate: refuse any IPv4 literal, IPv6 literal or MAC address (any of the separators `:` `-` or the dotted xxxx.xxxx.xxxx form). |
| [`private-readme.mjs`](private-readme.mjs) | The private repository's README "At a glance" section and its figures, derived from the same public data and the same renderers as the public README (ECharts server-side SVG for charts, SVG at ELK's positions for graphs). |
| [`readme.mjs`](readme.mjs) | Generate the public README.md and its figures (docs/figures/*.svg) from the public data. |
| [`round-nodes.mjs`](round-nodes.mjs) | A right-angled line from one node of a finished drawing to another, round every node between them, for the links a layout leaves out: the tailnet links of machines that also have a cable (scripts/elk-layout.mjs). |
| [`serve.mjs`](serve.mjs) | A minimal static server for the static export in out/ (tests and local preview). |
| [`served.mjs`](served.mjs) | Wait, a bounded number of times, until production serves a given commit (revision.txt). |
<!-- gen:contents:end -->
