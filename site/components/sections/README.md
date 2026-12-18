---
title: sections
description: "The data-driven sections an entity page is composed of: facts, stats, badges, actions, tables, the ego graph, hop charts and bars."
audience: developers adding a kind of section or a fact to a page
---

# components/sections/

`Sections.tsx` renders a list of section specs from `src/lib/routes.mjs` (`COMPOSE`,
`catalogue()`). Facts, stats, badges and actions are server components. The table and the
charts are client components, server-rendered with every fact first. `Rich.tsx` renders the
inline content of a spec, and `charts.ts` builds the ECharts options, pure functions the unit
tests check.

What two pages share lives here too, never in one page's folder: `Copy.client.tsx`, a command
with a copy button (the Install page and the landing page), and `what-if.ts`, the pure model of
stopping nodes and cutting links (the Network page and the landing page's network demo).

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`Bars.client.tsx`](Bars.client.tsx) | Horizontal bars, each a link to its entity: one bar per item, one series per measure. |
| [`charts.ts`](charts.ts) | ECharts options of the data-driven chart sections (ego, hops, bars), pure functions of the section's props and the theme tokens, so the same option is built in the browser and checked in the unit tests. |
| [`Copy.client.tsx`](Copy.client.tsx) | A command with a copy button (the Install page and the landing page's install line). |
| [`DataTable.client.tsx`](DataTable.client.tsx) | A Flowbite Pro table of inline content, with an optional search box and sortable headers (numbers sort numerically). |
| [`Ego.client.tsx`](Ego.client.tsx) | The ego graph of an entity page: the node in the middle, its neighbours on a ring, every node a link to its page. |
| [`force-layout.ts`](force-layout.ts) | A deterministic force-directed layout for the relation graphs (Fruchterman and Reingold, 1991): nodes repel, edges pull, gravity keeps loose nodes near the centre, and the step cools to zero. |
| [`Graph.client.tsx`](Graph.client.tsx) | The relation graph of a whole kind (recipes, rules, terms): force-directed, draggable and zoomable, each node a link to its page. |
| [`Hops.client.tsx`](Hops.client.tsx) | A hop chart: round-trip time per hop, one line per path; a hop with a page opens it. |
| [`Rich.tsx`](Rich.tsx) | Inline content of a section spec (src/lib/routes.mjs): text, arrays, and the nodes for an entity link (a glossary term's with its definition), an external link, code, bold, a badge (a link when it names a facet value) and a measured state. |
| [`Sections.tsx`](Sections.tsx) | The data-driven sections an entity page (and the catalogues, the Measured and the API pages) is composed of: a list of specs from src/lib/routes.mjs rendered in order. |
| [`what-if.ts`](what-if.ts) | The what-if model of the Network page and the landing page's network demo: cut links and stop machines, then ask every machine that is still running how it reaches the internet and a DNS resolver. |
<!-- gen:contents:end -->
