---
title: cytoscape
description: The Cytoscape.js renderer of the graph component; loaded with import() when a graph comes near the viewport.
audience: developers changing how a graph is drawn
---

# components/viz/cytoscape/

`CytoscapeGraph.client.tsx` draws a GraphSpec with Cytoscape.js. It is the `cytoscape` entry of
`RENDERERS` in `../Graph.client.tsx` and is never imported elsewhere (rule
`project.viz-one-layer`).

- **Positions come with the page.** ELK laid out every arrangement at build time
  (`src/lib/graph-layout.mjs`); the renderer picks the wide one (cards with an icon per role, the
  role noun and a tailnet dot), the middle one where the names of the wide one would be under 12 px,
  or, under 680 px, the narrow one (round icons with the name below), and fits it to its box
  (`variantOf()` in `src/lib/graph-view.mjs`). The browser runs no layout.
- **Cytoscape draws the edges and owns the viewport.** Edges follow ELK's routes, coloured and
  dashed by link kind from the palette of the current theme; the tailnet overlay is faint and
  lies under the rest. Pointing at or focusing a node lights its links and
  fades the rest. The label of a bent line stands on the stretch it shares with no other, clear of
  every node, name and label (`labelSpots()` in `src/lib/graph-preset.mjs`).
- **A node is an element, not a shape on the canvas.** Cards, icons and edge labels stand in a
  layer that follows the viewport, so a node is a link (`href` from the spec): a click, a middle
  click, the keyboard and a screen reader reach its page. A node the keyboard reaches outside the
  box comes to its middle.
- **The page scrolls.** A plain wheel and one finger scroll the page, also from a card. Ctrl or
  Cmd + wheel, two fingers, a mouse drag, the buttons and the keys `+` `-` `0` and arrows move the
  graph. On a phone a Fit button appears once the view has moved.
- **A click on an edge** means the nearest line within reach, and a quiet line only where no other
  passes (`hitEdge` in `src/lib/graph-view.mjs`); Cytoscape's own picking ignores that order.
- **Test handle:** `window.__graphs[id]` with `library: 'cytoscape'`, `layout`, `variant`,
  `nodes()`, `edges()`, `box(id)`, `marked(mark)`, `labelled()`, `route(id)`, `edgePoint(id)`, `empty()`,
  `zoom()` and `pan()`.

The gestures and the segment routes are ported from the owner's grand-finale
(`site/static/js/gf-graph.js`) and hub (`static/js/graph-view.js`), which draw their nodes on the
canvas. Cytoscape.js is MIT licensed.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`CytoscapeGraph.client.tsx`](CytoscapeGraph.client.tsx) | The Cytoscape.js renderer of a GraphSpec (components/viz/Graph.client.tsx names it; nothing else imports cytoscape). |
| [`edges.client.ts`](edges.client.ts) | The edges of a graph as Cytoscape.js draws them: each along its route, between the points ELK (or a view's preset) gave its ends, coloured and dashed by link kind, with an arrow when directed. |
| [`gestures.client.ts`](gestures.client.ts) | The gestures of a graph, by the convention of a map: the page keeps its own scrolling (a plain wheel, one finger, also one that starts on a card), and Ctrl or Cmd + wheel (a trackpad's pinch is one), two fingers, a mouse drag on the background, and the keys + - 0 and the arrows move the graph. |
| [`nodes.client.tsx`](nodes.client.tsx) | The nodes of a graph as elements over the drawing: a card, or a round icon with its name. |
<!-- gen:contents:end -->
