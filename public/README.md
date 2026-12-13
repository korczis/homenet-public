---
title: "public"
description: "The anonymised snapshot the public site and README are built from; checked for leaks."
audience: [human, agent]
---

# public/

Written by `../scripts/export_public.py`. `homenet.json` carries
pseudonyms, roles, links and the design, never an address, MAC, real host name or tailnet name.
`just leak-scan <dir>` runs the same check on any folder.

| File | What it is | Made by |
| --- | --- | --- |
| `homenet.json` | the network as pseudonyms and design: hosts, links, DNS, monitoring, observability, decisions (schema `homenet.public/v1`) | `scripts/export_public.py` |
| `install.sh` | the bootnode a new machine runs (`curl -fsSL <site>/install.sh \| sh`); the site serves it | the same export, from `bootstrap/install.sh` |
| `ecosystem.json` | homenet's related public repositories and their relations (schema `homenet.ecosystem/v1`) | `site/scripts/ecosystem.mjs`, refreshed daily |
| `relations.json` | the hand-reviewed relations and the centre node (schema `homenet.relations/v1`) | a person, reviewed |

Nothing here is edited by hand except `relations.json`. The public site and README read only
this folder; see [`../docs/publishing.md`](../docs/publishing.md).

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`ecosystem.json`](ecosystem.json) | homenet.ecosystem/v1 |
| [`homenet.json`](homenet.json) | homenet.public/v1 |
| [`install.sh`](install.sh) | homenet bootnode: join this machine to the home mesh (Tailscale, home.arpa DNS, Majordomus). |
| [`relations.json`](relations.json) | homenet.relations/v1 |
<!-- gen:contents:end -->
