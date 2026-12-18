---
title: viz
description: "The viz layer: the one door to ECharts, the one graph component (Cytoscape.js, laid out by ELK at build time), the maximizable frame, URL state, Mermaid and the form controls of a view."
audience: developers drawing a chart, a graph or a diagram
---

# components/viz/

- `layer.client.ts`: `ecInit()`, the only place that creates an ECharts instance; the palette,
  theme tokens, motion and the theme watcher. It is light: `ecInit()` loads ECharts
  (`echarts.client.ts`, where the chart types are registered) with `import()` on the first
  chart, and the graph component loads Cytoscape.js when a graph comes near the viewport, so a
  page without a chart or a graph downloads neither (`tests/e2e/budget.spec.mjs` holds the first-load byte budget).
- `Graph.client.tsx`: the one graph component (rule `project.viz-one-layer`). It draws a
  GraphSpec (`src/lib/graph-spec.mjs`: nodes, edges, groups, link kinds, layout hint, built
  from the public data) with the positions ELK computed at build time
  (`src/lib/graph-layout.mjs`, `scripts/elk-layout.mjs`) or a pure function did
  (`src/lib/graph-preset.mjs`), inside the Frame, with a legend and a screen-reader list. The
  view marks nodes and edges by id and hears clicks on a node, an edge and the background. On a
  phone every arrangement runs from the top down, in a box as tall as it is. Each name is whole
  and at least 12 px (`tests/e2e/graph-labels.spec.mjs` opens every graph at 390, 1024 and 1440 px):
  an arrangement whose names a laptop's column would shrink below that has a `mid` beside it. `one`
  names the node whose links a phone draws, and a tap shows another's (`?of=`). `RENDERERS` names the library that draws it: today
  `cytoscape` (`cytoscape/CytoscapeGraph.client.tsx`), loaded with `import()` when a graph comes
  near the viewport; a load that fails is said, and the list of nodes and links is shown. Its
  test handle `window.__graphs[id]` is renderer-neutral (`library`, `layout`, `variant`,
  `nodes()`, `edges()`, `box(id)`, `marked(mark)`, `labelled()`, `edgePoint(id)`, `empty()`,
  `zoom()`, `pan()`). Every graph of the site is drawn by it: the landing page's network, the Network
  lab, the route finder, the monitoring pipeline, the related repositories, the neighbourhood on
  every entity page and the relations of a catalogue. `own` makes the box as tall as its graph. With
  `walk`, a phone shows one node and what it is linked to, and a tap goes on to the next; with
  `fold`, one node for each kind of relation, and a tap shows the neighbours it stands for.
- `use-echart.client.ts`: the hook that mounts a chart into a frame's box and redraws it with
  the theme.
- `Frame.client.tsx`: the maximizable frame around every visual (`?max=`, Escape, inert).
- `url-state.client.ts`: a view's parameters in the address, merged, never rebuilt.
- `Mermaid.client.tsx`: a diagram drawn with the current theme.
- `Controls.tsx`: the select (flowbite-react's `Select`, the one select of every toolbar) and
  the checkbox of a view's parameters.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`cytoscape/`](cytoscape/README.md) | The Cytoscape.js renderer of the graph component; loaded with import() when a graph comes near the viewport. |
| [`Controls.tsx`](Controls.tsx) | The parameters of a view, in the Flowbite form style: a labelled select and a checkbox. |
| [`echarts.client.ts`](echarts.client.ts) | ECharts itself, with exactly the charts and components the site uses. |
| [`Frame.client.tsx`](Frame.client.tsx) | The maximizable frame around every visual (the layer's job, never a chart's): a Pro card with a toolbar (title, the view's parameters, maximize) and the box the visual draws into. |
| [`Graph.client.tsx`](Graph.client.tsx) | The one graph component: a GraphSpec (src/lib/graph-spec.mjs, positions from src/lib/graph-layout.mjs or src/lib/graph-preset.mjs) drawn inside the layer's maximizable |
| [`layer.client.ts`](layer.client.ts) | The viz layer: the one door to ECharts (ecInit), the validated palette, theme tokens, motion that honours prefers-reduced-motion, and the theme watcher every chart and graph redraws on. |
| [`Mermaid.client.tsx`](Mermaid.client.tsx) | A Mermaid diagram from a source derived from the data (src/lib/diagrams.mjs). |
| [`url-state.client.ts`](url-state.client.ts) | URL state: every view keeps its parameters in the address, so a configured view is a link. |
| [`use-echart.client.ts`](use-echart.client.ts) | Mount one ECharts chart into a frame's box through the layer: build the option from the theme, redraw when the theme or the inputs change, and open the page of a clicked mark (a data item with an `href`). |
<!-- gen:contents:end -->
