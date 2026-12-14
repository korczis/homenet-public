---
title: "public"
description: "The anonymised snapshot the public site and README are built from; checked for leaks."
audience: [human, agent]
---

# public/

Up: homenet

The anonymised snapshot of homenet that the public site and the public README are built from.
`homenet.json` holds pseudonyms, roles, links and the design: never an address, a MAC, a real
host name or the tailnet name. `install.sh` is the installer a new machine runs
(`../bootstrap/`).

`homenet.json` is written by `../scripts/export_public.py` and
checked for leaks before it is written. `just leak-scan <dir>` runs the same check over any tree.
The check runs only here, on the private side, because only this side knows the private words.
They are never published in any form, not even hashed: an earlier hashed list was withdrawn
because short words can be recovered from their hashes. The whole contract:
[`../docs/publishing.md`](../docs/publishing.md).

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`ecosystem.json`](ecosystem.json) | homenet.ecosystem/v1 |
| [`homenet.json`](homenet.json) | homenet.public/v1 |
| [`install.sh`](install.sh) | homenet bootnode: join this machine to the home mesh (Tailscale, home.arpa DNS, Majordomus). |
| [`relations.json`](relations.json) | homenet.relations/v1 |
<!-- gen:contents:end -->
