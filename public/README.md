---
title: "public"
description: "The anonymised snapshot the public site and README are built from; checked for leaks."
audience: [human, agent]
---

# public/

Written by `../scripts/export_public.py`. `homenet.json` carries
pseudonyms, roles, links and the design, never an address, MAC, real host name or tailnet name;
`install.sh` is the bootnode. The private words are never published in any form (an earlier
hashed denylist was withdrawn: short words hash reversibly). `just leak-scan <dir>` runs the
check, here on the private side, over the exact tree before it is pushed.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`ecosystem.json`](ecosystem.json) | homenet.ecosystem/v1 |
| [`homenet.json`](homenet.json) | homenet.public/v1 |
| [`install.sh`](install.sh) | homenet bootnode: join this machine to the home mesh (Tailscale, home.arpa DNS, Majordomus). |
| [`relations.json`](relations.json) | homenet.relations/v1 |
<!-- gen:contents:end -->
