---
title: query
description: The client components of the Query page (query.html), SQL over the public data in the browser.
audience: developers changing the query console
---

# components/pages/query/

`Console.client.tsx` is the query console: the reader's SQL (`?sql=`) runs in sql.js, SQLite
compiled to WebAssembly and served from the export (`vendor/sqljs/`), over the entity tables the
API publishes (`api/entities/<table>.json`). The answer is a Pro table and, when a column is all
numbers, a bar chart whose bars open their entity's page. The tables and the example queries
come from `src/lib/registry.mjs` through `../Query.tsx`.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`Console.client.tsx`](Console.client.tsx) | The query console: SQL over a table per entity kind, run in this browser by sql.js (SQLite compiled to WebAssembly, self-hosted under vendor/sqljs/). |
<!-- gen:contents:end -->
