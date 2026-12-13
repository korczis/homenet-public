---
title: lib
description: Pure derivations over the public data, Mermaid sources, HTML helpers and the page registry.
audience: developers; anyone checking how a number on the site is computed
---

# src/lib/

| File | Runs in | What it does |
| --- | --- | --- |
| `model.mjs` | Node and browser | counts, Dijkstra and single points of failure, split-horizon answers, chart series, URL state, ecosystem graph and radial layout, the monitoring pipeline with its failure model, layered DAG layout, installer steps, the palette |
| `diagrams.mjs` | Node | Mermaid sources (topology, DNS sequence, pipeline, review loop, tooling) |
| `html.mjs` | Node | Flowbite-style markup helpers (cards, stats, tables, frames, controls) and the shell highlighter |
| `pages.mjs` | Node | the page registry, the shell and every page body |

No number on the site is typed by hand: each comes from a function here.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`diagrams.mjs`](diagrams.mjs) | Mermaid sources derived from the public data. The site renders them with Mermaid in the |
| [`html.mjs`](html.mjs) | Small HTML helpers adapted from the Flowbite Pro admin dashboard markup (shell, page header, |
| [`model.mjs`](model.mjs) | Pure derivations over public/homenet.json and public/ecosystem.json. |
| [`pages.mjs`](pages.mjs) | The page registry and every page's server-rendered body. Node only (scripts/build.mjs). |
<!-- gen:contents:end -->
