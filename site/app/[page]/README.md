---
title: [page]
description: The one dynamic route that exports every story page, catalogue and entity page as a flat X.html.
audience: developers changing the routing
---

# app/[page]/

`page.tsx` exports one file per entry of the route table (`routeTable()` in
`src/lib/site.mjs`): `generateStaticParams` lists the slugs, `generateMetadata` gives each its
title, description, canonical address and OpenGraph, and the page renders what
`components/pages/resolve.tsx` resolves the slug to.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`page.tsx`](page.tsx) | Every other route, exported as a flat X.html: the story pages, one catalogue per kind and one page per entity, all from the route table (no typed page list). |
<!-- gen:contents:end -->
