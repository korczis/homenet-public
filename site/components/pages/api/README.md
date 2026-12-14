---
title: api
description: The client components of the API & MCP page (api.html).
audience: developers changing the API page
---

# components/pages/api/

`TryIt.client.tsx` fetches any endpoint of the OpenAPI document from the site itself and shows
the answer with its status and size (`?try=`). The endpoints come from `src/lib/api.mjs` through
`../Api.tsx`.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`TryIt.client.tsx`](TryIt.client.tsx) | Try the API in the page: pick an endpoint of the OpenAPI document, fetch the static file it names from this site, and read the answer with its status and size. |
<!-- gen:contents:end -->
