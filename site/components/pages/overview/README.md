---
title: overview
description: The client components of the landing page (index.html).
audience: developers changing the landing page
---

# components/pages/overview/

`Preview.client.tsx` is the landing page's network preview: every machine and link, a GraphSpec
drawn by the viz layer's graph component (`../../viz/Graph.client.tsx`, Cytoscape.js, laid out
by ELK at build time), in a layout the reader picks (`?preview=`); clicking a node opens the
Network page focused on it. The rest of the landing page is static markup in
`../Overview.tsx`:

- the hero is the page's h1 (`header: false` in `PAGES`): an honest build label (the commit and
  the date of the measurement, "snapshot"), the install line with the install page's copy
  button (`../../sections/Copy.client.tsx`) as the primary call to action;
- three demos, each a scenario derived from the data with a deep link that opens it: the
  single loss between machines that cuts off the most (`network.html?stop=` or `?cut=`), a
  machine away from home asking for a LAN-only one with the first resolver down
  (`dns.html?client=&target=&down=`), and the pipeline part whose loss silences the most
  (`observability.html?break=`); a demo the data has no scenario for is left out;
- the numbers, the preview beside the latest measurement, one card per story page, the
  catalogue map, the positioning and the culture.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`Preview.client.tsx`](Preview.client.tsx) | The landing page's network preview: every machine and link, drawn by the viz layer's one graph component from a GraphSpec the page builds from the public data (src/lib/graph-spec.mjs, laid out at build time by src/lib/graph-layout.mjs). |
<!-- gen:contents:end -->
