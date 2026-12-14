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
| `api.mjs` | Node | the static JSON API (`api/*.json`), its OpenAPI 3.1 document and the validator every file passes, `llms.txt`, and the MCP tool table |

No number on the site is typed by hand: each comes from a function here.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`api.mjs`](api.mjs) | The machine-readable surfaces of the public site: a static JSON API under api/, the OpenAPI 3.1 document that describes exactly those files, and llms.txt for AI agents. |
| [`apipage.mjs`](apipage.mjs) | The "API & MCP" page: every endpoint, every MCP tool and the llms.txt, derived from the same tables the files and the server are generated from (src/lib/api.mjs). |
| [`components.mjs`](components.mjs) | Server rendering of the data-driven components an entity page is made of (src/lib/routes.mjs composes them). |
| [`diagrams.mjs`](diagrams.mjs) | Mermaid sources derived from the public data. |
| [`html.mjs`](html.mjs) | Small HTML helpers adapted from the Flowbite Pro admin dashboard markup (shell, page header, cards, stat cards, badges, tables). |
| [`measuredpage.mjs`](measuredpage.mjs) | The "Measured" page: what the core saw with nmap, traceroute and fping, composed from the same data-driven components as every entity page. |
| [`model.mjs`](model.mjs) | Pure derivations over public/homenet.json and public/ecosystem.json. |
| [`pages.mjs`](pages.mjs) | The page registry and every page's server-rendered body. |
| [`routes.mjs`](routes.mjs) | Every entity of the public data gets its own route, its own page and its own link, all derived: the route table, the breadcrumbs, the search index, the sidebar counts and every cross-link come from here, never from a typed list. |
<!-- gen:contents:end -->
