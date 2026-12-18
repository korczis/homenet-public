---
title: flow
description: The React Flow renderer of the graph component; loaded with import() when a graph mounts.
audience: developers changing how a graph is drawn
---

# components/viz/flow/

`FlowGraph.client.tsx` draws a GraphSpec with React Flow (`@xyflow/react`). It is the `flow`
entry of `RENDERERS` in `../Graph.client.tsx` and is never imported elsewhere (rule
`project.viz-one-layer`).

- **Positions come with the page.** ELK laid out every arrangement at build time
  (`src/lib/graph-layout.mjs`); the renderer picks the wide one (cards with an icon per role,
  the role noun and a tailnet dot) or, under 560 px, the narrow one (round icons with the name
  below), and fits it to its box.
- **Edges follow ELK's routes**, coloured and dashed by link kind from the palette of the
  current theme; the tailnet overlay is faint. Pointing at or focusing a node lights its links.
- **The page scrolls.** A plain wheel and a touch drag scroll the page; zoom is Ctrl+wheel or
  the zoom buttons (desktop only).
- **A node is a link** (`href` from the spec, built by the caller's link function), so a click,
  a middle click and a keyboard reach its page.
- **Test handle:** `window.__graphs[id]` with `library: 'xyflow'`, `layout`, `variant`,
  `nodes()`, `edges()` and `box(id)` (the rendered box of a node).

The React Flow attribution is hidden (`proOptions.hideAttribution`), which its licence allows;
this page credits it: React Flow by xyflow, MIT.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`FlowGraph.client.tsx`](FlowGraph.client.tsx) | The React Flow renderer of a GraphSpec (components/viz/Graph.client.tsx names it; nothing else imports @xyflow/react). |
<!-- gen:contents:end -->
