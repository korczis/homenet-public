---
title: scripts
description: Build, README and figures, leak gate, ecosystem refresh, public export, local server and production wait.
audience: developers and CI
---

# site/scripts/

| Script | Does | Exit codes |
| --- | --- | --- |
| `build.mjs` | renders `dist/` | 0 |
| `api.mjs` | `writeApi()`: writes `api/*.json`, `api/openapi.json` and `llms.txt` into the build output after checking every file against the OpenAPI document (module) | - |
| `readme.mjs` | writes or `--check`s the root README and `docs/figures/` | 0, 1 stale, 2 private repo |
| `figures.mjs` | ECharts SSR and Cytoscape headless figures (module) | - |
| `leak-gate.mjs` | generic gate: refuses IPv4, IPv6 and MAC literals in files (the private words are checked only on the private side) | 0, 1 leak, 2 usage |
| `ecosystem.mjs` | refreshes or `--check`s `public/ecosystem.json` from public APIs | 0, 1 problems |
| `export-tree.mjs` | writes the public tree from the private repository (kept there; not part of the public tree) | 0, 2 refused |
| `serve.mjs` | serves `dist/` under `/homenet-public/` | - |
| `served.mjs` | waits, bounded, until production serves a commit | 0, 10 behind, 12 unknown |
| `e2e-coverage.mjs` | turns the Playwright V8 coverage into line coverage and gates it | 0, 1 below |

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`api.mjs`](api.mjs) | Write the static JSON API (api/*.json, api/openapi.json) and llms.txt into the build output. |
| [`build.mjs`](build.mjs) | Build the static site into site/dist/ from public/homenet.json and public/ecosystem.json. |
| [`e2e-coverage.mjs`](e2e-coverage.mjs) | Gate every first-party module the site serves on line coverage from the Playwright suite. |
| [`ecosystem.mjs`](ecosystem.mjs) | Derive public/ecosystem.json: homenet among the owner's related public repositories. |
| [`figures.mjs`](figures.mjs) | Figures for the public README, rendered at build time from the public data: ECharts server-side rendering (SVG) for charts, Cytoscape (headless layout) for graphs. |
| [`leak-gate.mjs`](leak-gate.mjs) | Generic public leak gate: refuse any IPv4 literal, IPv6 literal or MAC address (any of the separators `:` `-` or the dotted xxxx.xxxx.xxxx form). |
| [`private-readme.mjs`](private-readme.mjs) | The private repository's README "At a glance" section and its figures, derived from the same public data and the same renderers as the public README (ECharts server-side SVG, Cytoscape headless layout). |
| [`readme.mjs`](readme.mjs) | Generate the public README.md and its figures (docs/figures/*.svg) from the public data. |
| [`serve.mjs`](serve.mjs) | A minimal static server for dist/ (tests and local preview). |
| [`served.mjs`](served.mjs) | Wait, a bounded number of times, until production serves a given commit (revision.txt). |
<!-- gen:contents:end -->
