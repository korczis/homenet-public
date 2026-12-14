---
title: src
description: "The site's source outside the app: the shared model and route table, and the build-time data loader."
audience: developers changing a page, a number or a route
---

# src/

| Path | What it is |
| --- | --- |
| [`lib/`](lib/) | the pure model and route table, plain ES modules that run in Node and the browser |
| `data.ts` | the site's data at build time, for server components only: the checked data, the entity index, the routes, the sidebar and the build stamp |

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`lib/`](lib/README.md) | Pure derivations over the public data, the route and page registry, Mermaid sources, the search ranking and the API. |
| [`data.ts`](data.ts) | The site's data at build time (server components only): the public data with its schema checked, the entity index, the route table, the sidebar's navigation and the build stamp. |
<!-- gen:contents:end -->
