---
title: viz
description: "The viz layer: the one door to ECharts, the one graph component (React Flow, laid out by ELK at build time), the Cytoscape hook of the views not yet moved, the maximizable frame, URL state, Mermaid and the form controls of a view."
audience: developers drawing a chart, a graph or a diagram
---

# components/viz/

- `layer.client.ts`: `ecInit()`, the only place that creates an ECharts instance; the palette,
  theme tokens, motion and the theme watcher. It is light: `ecInit()` loads ECharts
  (`echarts.client.ts`, where the chart types are registered) with `import()` on the first
  chart, and `useGraph` loads Cytoscape the same way, so a page without a chart or a graph
  downloads neither (`tests/e2e/budget.spec.mjs` holds the first-load byte budget).
- `Graph.client.tsx`: the one graph component (rule `project.viz-one-layer`). It draws a
  GraphSpec (`src/lib/graph-spec.mjs`: nodes, edges, groups, link kinds, layout hint, built
  from the public data) with the positions ELK computed at build time
  (`src/lib/graph-layout.mjs`, `scripts/elk-layout.mjs`), inside the Frame, with a legend and a
  screen-reader list. `RENDERERS` names the library that draws it: today `flow`
  (`flow/FlowGraph.client.tsx`, React Flow), loaded with `import()` when a graph mounts. Its
  test handle `window.__graphs[id]` is renderer-neutral (`library`, `layout`, `variant`,
  `nodes()`, `edges()`, `box(id)`). The landing page's "The network, live" uses it; the other
  graph views move to it one by one, and Cytoscape leaves with the last.
- `use-echart.client.ts` and `use-graph.client.ts`: hooks that mount a chart or a graph into a
  frame's box and redraw it with the theme.
- `graph.ts`: the shared Cytoscape style and layouts, pure functions of the theme.
- `Frame.client.tsx`: the maximizable frame around every visual (`?max=`, Escape, inert).
- `url-state.client.ts`: a view's parameters in the address, merged, never rebuilt.
- `Mermaid.client.tsx`: a diagram drawn with the current theme.
- `Controls.tsx`: the select (flowbite-react's `Select`, the one select of every toolbar) and
  the checkbox of a view's parameters.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`flow/`](flow/README.md) | The React Flow renderer of the graph component; loaded with import() when a graph mounts. |
| [`Controls.tsx`](Controls.tsx) | The parameters of a view, in the Flowbite form style: a labelled select and a checkbox. |
| [`echarts.client.ts`](echarts.client.ts) | ECharts itself, with exactly the charts and components the site uses. |
| [`Frame.client.tsx`](Frame.client.tsx) | The maximizable frame around every visual (the layer's job, never a chart's): a Pro card with a toolbar (title, the view's parameters, maximize) and the box the visual draws into. |
| [`Graph.client.tsx`](Graph.client.tsx) | The one graph component: a GraphSpec (src/lib/graph-spec.mjs, positions from src/lib/graph-layout.mjs) drawn inside the layer's maximizable Frame, by a renderer named here and nowhere else, so the library that draws a graph changes in one place. |
| [`graph.ts`](graph.ts) | Cytoscape style and layouts shared by every graph view (network, route finder, pipeline, ecosystem): pure functions of the theme tokens, so the browser and the unit tests build the same style. |
| [`layer.client.ts`](layer.client.ts) | The viz layer: the one door to ECharts (ecInit), the validated palette, theme tokens, motion that honours prefers-reduced-motion, and the theme watcher every chart and graph redraws on. |
| [`Mermaid.client.tsx`](Mermaid.client.tsx) | A Mermaid diagram from a source derived from the data (src/lib/diagrams.mjs). |
| [`url-state.client.ts`](url-state.client.ts) | URL state: every view keeps its parameters in the address, so a configured view is a link. |
| [`use-echart.client.ts`](use-echart.client.ts) | Mount one ECharts chart into a frame's box through the layer: build the option from the theme, redraw when the theme or the inputs change, and open the page of a clicked mark (a data item with an `href`). |
| [`use-graph.client.ts`](use-graph.client.ts) | Mount one Cytoscape graph into a frame's box: the shared style, a layout, Ctrl + wheel zoom (a plain wheel scrolls the page), a refit when the box resizes (maximize, restore), a restyle when the theme changes, and a test handle at window.__graphs[box.id]. |
<!-- gen:contents:end -->
