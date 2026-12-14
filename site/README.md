---
title: site
description: The public site and README generator, derived from public/homenet.json and public/ecosystem.json.
audience: developers who want to build, test or change the site
---

# site/

A static site built on Flowbite (Tailwind) with Cytoscape.js, Apache ECharts, p5.js, Mermaid and
marked, and the generator of the root README. Everything is computed from `../public/*.json`.

| Folder | What it holds |
| --- | --- |
| [`src/`](src/) | page model, page bodies, client modules, styles |
| [`scripts/`](scripts/) | build, README and figures, leak gate, ecosystem refresh, export, serve |
| [`tests/`](tests/) | unit tests (Vitest) and end-to-end tests (Playwright) |

| Command | Does |
| --- | --- |
| `yarn build` | renders `dist/` (pages, data copy, client modules, vendor bundles, CSS) |
| `yarn readme` / `yarn readme:check` | writes or checks `../README.md` and `../docs/figures/` |
| `yarn ecosystem` / `yarn ecosystem:check` | refreshes or checks `../public/ecosystem.json` |
| `yarn leak` | public leak gate over `dist/` |
| `yarn test` | unit tests, 100% line coverage of `src/lib/` and `scripts/` |
| `yarn e2e` | Playwright over every page; 100% line coverage of every module the build serves (run `yarn test` first) |
| `yarn verify` | all of the above in CI order |

`yarn readme` refuses to run inside the private repository; there,
`node scripts/export-tree.mjs --out DIR` writes the public tree; it runs only in the private repository and is not exported.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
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
