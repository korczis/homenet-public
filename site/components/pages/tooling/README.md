---
title: tooling
description: The route finder of the Tooling page.
audience: developers changing the Tooling page
---

# components/pages/tooling/

The interactive part of the Tooling page (`../Tooling.tsx`).

`RouteFinder.client.tsx` runs `shortestPath()` and `chokepoints()` from `src/lib/model.mjs`.
This is the Dijkstra algoglyph runs, over the link costs. It works between two nodes of the
data and over the link kinds the reader allows. The route is drawn on the graph, and its single
points of failure are marked. A click on a node sets the next endpoint, start first and then
end. The endpoints and the kinds (`from`, `to`, `via`) are kept in the address.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`RouteFinder.client.tsx`](RouteFinder.client.tsx) | The route finder of the Tooling page: Dijkstra over the link costs, as algoglyph runs it, between two nodes of the data and over the allowed link kinds. |
<!-- gen:contents:end -->
