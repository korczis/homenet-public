---
title: network
description: The topology lab of the Network page and its what-if model.
audience: developers changing the Network page
---

# components/pages/network/

The interactive parts of the Network page (`../Network.tsx`). Everything is computed in the
browser from the data the page hands over; there is no server.

- `Lab.client.tsx` owns the view and keeps all of it in the address: `kinds`, `layout`, `node`,
  `from`, `to`, `cut`, `stop` and `tool`. It mounts the topology through the shared graph layer
  and arranges it: the tree runs from the internet down, and the tailnet with the machines that
  reach home only through it stands in a column to the right.
- `NodePanel.client.tsx`, `RouteCard.client.tsx` and `WhatIf.client.tsx` render the view: the
  chosen node, the algoglyph shortest paths, and the what-if.
- The pure what-if model is shared with the landing page, so it lives in
  `../../sections/what-if.ts`. It stops nodes and cuts links, then runs the Dijkstra of
  `src/lib/model.mjs` over the link costs. The server uses it for the "What a single loss cuts
  off" table; the browser uses it for the reader's scenario. Vitest covers it through the page
  render; `tests/e2e/network.spec.mjs` checks the browser against its own run of the Dijkstra.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`Lab.client.tsx`](Lab.client.tsx) | The topology lab of the Network page: the graph (the tree from the internet down, the tailnet overlay in a column to the right, a green ring on every tailnet machine), the kind filter, the layout, the node panel, the algoglyph shortest paths lit on the graph, and the what-if (stop a machine, cut a link) recomputed in the browser. |
| [`NodePanel.client.tsx`](NodePanel.client.tsx) | The node panel of the Network page: the chosen node's facts, services and links, each link a way to the neighbour's panel or a what-if cut, and the node itself a what-if stop. |
| [`RouteCard.client.tsx`](RouteCard.client.tsx) | The algoglyph shortest paths of the Network page: pick a machine and a target, and the path algoglyph computed lights up on the topology. |
| [`WhatIf.client.tsx`](WhatIf.client.tsx) | The what-if card of the Network page: stop a node or cut a link (here, in the node panel or on the graph), then read who loses the internet or DNS and every machine's new shortest path, all computed in the browser from the data (components/sections/what-if.ts over the Dijkstra of src/lib/model.mjs). |
<!-- gen:contents:end -->
