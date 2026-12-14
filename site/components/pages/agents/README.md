---
title: agents
description: The client components of the For AI agents page (agents.html).
audience: developers changing the agents page or the tool registry
---

# components/pages/agents/

`Harness.client.tsx` calls any tool of the registry in the browser, with an example argument
derived from the data, and shows the answer an agent gets over WebMCP or MCP (`?tool=`). The
tool list comes from `src/lib/api.mjs` `TOOLS` through `../Agents.tsx`.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`Harness.client.tsx`](Harness.client.tsx) | The in-page tool harness of the agents page: pick any tool of the registry, edit its arguments (an example derived from the data is filled in), call it in this browser and read the answer exactly as an agent would get it over WebMCP or MCP. |
<!-- gen:contents:end -->
