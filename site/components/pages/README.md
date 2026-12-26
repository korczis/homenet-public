---
title: pages
description: One body per story page, the catalogue and entity pages, and the resolver that maps a slug to its metadata and body.
audience: developers adding or porting a page
---

# components/pages/

`<Name>.tsx` is the page body, a server component that takes `{ site }`. Its interactive parts
are client components in `<name>/`, which belongs to that page only. `resolve.tsx` maps a slug
to the page's metadata and body; `STORY` names the component of every story page, and a unit
test holds it to `PAGES` in `src/lib/site.mjs` (a page without a component, an icon or a group
fails). A page links to another through `src/lib/links.mjs`, never by a literal `X.html`.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`agents/`](agents/README.md) | The client components of the For AI agents page (agents.html). |
| [`api/`](api/README.md) | The client components of the API & MCP page (api.html). |
| [`compare/`](compare/README.md) | The market chart and its category filter on the How it compares page. |
| [`decisions/`](decisions/README.md) | The explorer of every ADR and consensus round on the Decisions page, with the verdicts chart. |
| [`dns/`](dns/README.md) | The split-horizon simulator of the DNS page. |
| [`docs/`](docs/README.md) | The Docs pages of the site, one per Markdown file the public repository publishes. |
| [`ecosystem/`](ecosystem/README.md) | The client components of the Ecosystem page. |
| [`install/`](install/README.md) | The copy button and the step-by-step walk through the installer on the Install page. |
| [`network/`](network/README.md) | The topology lab of the Network page and its what-if model. |
| [`observability/`](observability/README.md) | The "break a part" simulator, the alert filter and the charts of the Observability page. |
| [`overview/`](overview/README.md) | The client components of the landing page (index.html). |
| [`query/`](query/README.md) | The client components of the Query page (query.html), SQL over the public data in the browser. |
| [`tooling/`](tooling/README.md) | The route finder of the Tooling page. |
| [`Agents.tsx`](Agents.tsx) | For AI agents (agents.html): the four ways an agent reads homenet (WebMCP in the page, llms.txt, the JSON API with OpenAPI, the stdio MCP server), the tools listed from the one registry they all share (TOOLS in src/lib/registry.mjs), and a harness that calls each tool in the browser. |
| [`Api.tsx`](Api.tsx) | API & MCP (api.html): every endpoint, every MCP tool and the llms.txt, derived from the same tables the files and the server are generated from (src/lib/api.mjs), and a try-it that fetches any endpoint's file from this site. |
| [`Catalogue.tsx`](Catalogue.tsx) | A catalogue page (machines.html, links.html, ...): every entity of one kind in one searchable, sortable Flowbite Pro table, each row linking to the entity's page, its prose with the glossary linked. |
| [`Compare.tsx`](Compare.tsx) | How it compares (compare.html): the positioning statement, the numbers of the round, the market tool by tool with its category filter (compare/Market.client.tsx), what is distinctive, what homenet does not claim, and the resolutions of the consensus round. |
| [`Decisions.tsx`](Decisions.tsx) | Decisions (decisions.html): how decisions are made, the review loop, the explorer of every ADR and consensus round with the verdicts per round (decisions/Explorer.client.tsx), and the same records as Markdown rendered at build time. |
| [`Dns.tsx`](Dns.tsx) | DNS (dns.html): one name per machine, answered differently at home and away; the split-horizon simulator (client, name, resolvers down) that animates a query's path and fails over, and the conversation as a sequence diagram. |
| [`Ecosystem.tsx`](Ecosystem.tsx) | Ecosystem (ecosystem.html): homenet among the owner's related public projects, as the scan of the workspace found them (scripts/ecosystem.mjs, rule project.ecosystem-derived): the relation graph with its relation filter, the languages, one card per repository and every relation with its evidence. |
| [`Entity.tsx`](Entity.tsx) | An entity page (host-core.html, alert-....html, ...): the sections its kind composes (COMPOSE in src/lib/routes.mjs), rendered by the data-driven section components, with the glossary linked in every plain-text fact (linkFacts) and every title or label that names a collection linked to its catalogue (linkHeadings). |
| [`Features.tsx`](Features.tsx) | Features (features.html): the feature existence matrix. |
| [`Install.tsx`](Install.tsx) | Install / join (install.html): the one line that joins a machine with its copy button (sections/Copy.client.tsx), the steps walked one at a time beside the installer lines that do them (install/Walk.client.tsx), and what the Majordomus hub gives. |
| [`Measured.tsx`](Measured.tsx) | Measured (measured.html): what the core saw with nmap, traceroute and fping, composed from the same data-driven sections as every entity page. |
| [`Network.tsx`](Network.tsx) | Network (network.html): the topology lab (graph, kind filter, layout, node panel, algoglyph shortest paths, and the "cut a link / stop a machine" what-if), what a single loss cuts off, how to read the graph, and every machine with its links. |
| [`Observability.tsx`](Observability.tsx) | Observability (observability.html): what is measured, where it goes, who gets woken up. |
| [`Overview.tsx`](Overview.tsx) | Overview (index.html), the landing page, in the Flowbite Pro marketing style. |
| [`Query.tsx`](Query.tsx) | Query (query.html): SQL over the public data, in the browser, with no server of ours. |
| [`resolve.tsx`](resolve.tsx) | Every route of the site, resolved from its slug: the page's metadata (title, lead, breadcrumb, kind, pager, schema.org description) and its body. |
| [`Tooling.tsx`](Tooling.tsx) | Tooling (tooling.html): Majordomus, algoglyph and the review loop; the route finder, which runs Dijkstra between two nodes over the allowed link kinds, draws the route on the graph and marks the single points of failure on the way. |
| [`Topology.tsx`](Topology.tsx) | Topology (topology.html): the network graded by hop — how far from the edge (the internet) each machine sits, drawn as a tiered graph, listed tier by tier, and backed by the shortest paths algoglyph computes over the link costs. |
<!-- gen:contents:end -->
