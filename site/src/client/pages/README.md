---
title: pages
description: One browser module per page; each declares its parameters and keeps them in the URL.
audience: developers changing one view
---

# src/client/pages/

| Module | View | Parameters in the URL |
| --- | --- | --- |
| `overview.mjs` | text and a Mermaid diagram | none (declared static) |
| `network.mjs` | Cytoscape topology, node panel, algoglyph shortest paths lit up on the graph | `kinds`, `layout`, `node`, `from`, `to` |
| `dns.mjs` | p5.js split-horizon simulator | `client`, `target`, `down` |
| `observability.mjs` | ECharts registry; the pipeline (Cytoscape, layered) with a failure simulator | `by`, `break`, `part` |
| `decisions.mjs` | marked Markdown, verdict chart | none (declared static) |
| `tooling.mjs` | route finder (Dijkstra) on Cytoscape | `from`, `to`, `via` |
| `compare.mjs` | market tools by category (ECharts), the filtered market table, resolutions | `category` |
| `ecosystem.mjs` | related repositories (Cytoscape), languages (ECharts) | `rel` |
| `install.mjs` | one-line installer with copy; steps and source are rendered at build time | none (declared static) |

Every frame also takes `max=<frame id>`.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`catalogue.mjs`](catalogue.mjs) | A catalogue: one searchable, sortable table of every entity of a kind. |
| [`compare.mjs`](compare.mjs) | How it compares: the market tools by category (ECharts), filtered with the table. |
| [`decisions.mjs`](decisions.mjs) | Decisions: the Markdown (rendered at build time) re-rendered by marked in the browser from its source, and a stacked bar of verdicts per consensus round. |
| [`dns.mjs`](dns.mjs) | DNS: a p5.js model of split-horizon answers. |
| [`ecosystem.mjs`](ecosystem.mjs) | Ecosystem: homenet at the centre of the owner's related public repositories (Cytoscape), and the language mix of every public repository (ECharts). |
| [`entity.mjs`](entity.mjs) | An entity's own page: every component on it is data-driven (src/lib/routes.mjs composes it, src/lib/components.mjs renders it); this module mounts the interactive ones. |
| [`install.mjs`](install.mjs) | Install / join: copy the one-line installer. |
| [`network.mjs`](network.mjs) | Network: the topology as a Cytoscape graph, with the algoglyph shortest paths lit up on it. |
| [`observability.mjs`](observability.mjs) | Observability: ECharts views of hosts[] and monitoring, through the layer's one door. |
| [`overview.mjs`](overview.mjs) | The overview page is static text plus a Mermaid diagram; app.mjs renders the diagram. |
| [`tooling.mjs`](tooling.mjs) | Tooling: the route finder runs the same Dijkstra algoglyph runs, over links[]. |
<!-- gen:contents:end -->
