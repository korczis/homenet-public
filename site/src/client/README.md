---
title: client
description: Browser modules - the shell (theme, Flowbite, Mermaid), the viz layer and the frames.
audience: developers changing interactivity
---

# src/client/

| File | What it does |
| --- | --- |
| `app.mjs` | loads the data, initialises Flowbite, theme, Mermaid and frames, then the page's module |
| `layer.mjs` | the one door to ECharts (`ecInit`), palette and theme tokens, URL state, maximizable frames (`?max=`, Escape restores) |
| `graph.mjs` | Cytoscape styles and layouts, Ctrl + wheel zoom |
| [`pages/`](pages/) | one module per page |

They are served unbundled, so the Playwright coverage maps to these source lines.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`pages/`](pages/README.md) | One browser module per page; each declares its parameters and keeps them in the URL. |
| [`app.mjs`](app.mjs) | Shell behaviour for every page: Flowbite components, theme, Mermaid diagrams, frames, and the page's own module, which receives the public data. |
| [`components.mjs`](components.mjs) | Mounts the interactive data-driven components that src/lib/components.mjs rendered: the ego graph (ECharts, through the layer's one door) and every searchable, sortable table. |
| [`graph.mjs`](graph.mjs) | Cytoscape helpers shared by the network, route and ecosystem views. |
| [`layer.mjs`](layer.mjs) | The viz layer: one door to ECharts (ecInit), the validated palette, theme tokens, URL state, and maximizable frames. |
| [`search.mjs`](search.mjs) | The global search in the navbar: every page and every entity of the site, from the derived index data/search.json (loaded on first use). "/" or Ctrl/Cmd+K focuses it; arrows move; Enter opens; Escape closes. |
<!-- gen:contents:end -->
