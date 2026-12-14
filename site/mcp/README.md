---
title: mcp
description: A stdio MCP server that answers questions about homenet from the public data.
audience: AI agents and the developers who register them
---

# site/mcp/

`server.mjs` is a stdio [MCP](https://modelcontextprotocol.io) server built on the official
`@modelcontextprotocol/sdk` (pinned in `../package.json`). Its tools are the table `TOOLS` in
[`../src/lib/registry.mjs`](../src/lib/registry.mjs), the one place a tool is declared. They
answer with the views of [`../src/lib/views.mjs`](../src/lib/views.mjs), the same pure
functions [`../src/lib/api.mjs`](../src/lib/api.mjs) writes the site's static JSON API
(`api/*.json`, `api/openapi.json`) and `llms.txt` from, so the server, the API and the site
cannot disagree.

| Tool | Arguments | Answers |
| --- | --- | --- |
| `list_hosts` | none | every machine with its facts and link degree |
| `get_host` | `name` | facts, neighbours, algoglyph paths from and to it, alert rules that can fire for it, measurements |
| `shortest_path` | `from`, `to`, `kinds?` | the cheapest route over the links (Dijkstra in `model.mjs`) |
| `dns_answer` | `client`, `target`, `down?` | the split-horizon view, resolver and answer (`model.mjs` `dnsAnswer`) |
| `list_alerts` | `severity?` | the alert rules, with counts per severity |
| `measured_hops` | `name` | the measured hops to a machine, or to `internet` (only when the data has `measured`) |

The rest is derived in the same table: one tool per entity kind (`machines`,
`links`, `open_ports`, ...: the kind's table, or the rows matching `id` or `search`), `query`
(one SQLite `SELECT` over those tables, run by sql.js) and `what_if` (the routes lost or made
longer when nodes or links are down). The same list is what the site's pages register with
WebMCP in the browser and what `llms.txt` and the agents page show (rule
`project.webmcp-every-entity`).

To add a tool, add one entry to `TOOLS` in `src/lib/registry.mjs` (`name`, `description`,
`inputSchema` built with `input()` and `named()`, an `example` the tests call it with, and
`run`); the server, WebMCP, `llms.txt` and the API and Agents pages list it without another
change. A new entity kind needs no entry: add it to `KINDS` in `src/lib/routes.mjs`.

## Run and register

```sh
yarn --cwd site install --frozen-lockfile
claude mcp add homenet -- node site/mcp/server.mjs     # from the repository root
yarn --cwd site mcp                                     # or run it by hand (stdio)
```

| Variable | Effect |
| --- | --- |
| (none) | reads `public/homenet.json` of this checkout |
| `HOMENET_DATA=path` | reads that file (schema `homenet.public/v1`) |
| `HOMENET_DATA_URL=url` | fetches it, e.g. `https://korczis.github.io/homenet-public/data/homenet.json` (`PUBLISHED_DATA` in `src/lib/deploy.mjs`) |
| `HOMENET_ECOSYSTEM=path` | the related repositories for `repositories` (default `public/ecosystem.json`; none when absent) |

A refused call (an unknown machine, a missing argument, no path) comes back as a tool error with
the reason. `tests/unit/mcp.test.mjs` calls every handler in process and makes one real stdio
round trip (initialize, `tools/list`, `tools/call`).

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`server.mjs`](server.mjs) | A stdio MCP server over homenet's public data: the tools of src/lib/registry.mjs (TOOLS), the same pure views that write the site's static JSON API. |
<!-- gen:contents:end -->
