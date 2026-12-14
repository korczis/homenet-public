---
title: dns
description: The split-horizon simulator of the DNS page.
audience: developers changing the DNS page
---

# components/pages/dns/

The interactive part of the DNS page (`../Dns.tsx`).

`Simulator.client.tsx` asks `dnsAnswer()` in `src/lib/model.mjs` which view and which resolver
answer a client. It keeps the client, the target and the resolvers that are down in the
address. It derives the legs of the query: each resolver that times out, the question, the
answer, and the connection, which goes through the subnet router when the target is LAN-only.
An SVG draws the legs, and a dot runs them one after another. Under
`prefers-reduced-motion` every leg is drawn at once and nothing moves.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`Simulator.client.tsx`](Simulator.client.tsx) | The split-horizon simulator of the DNS page: pick a client, the name it asks for and which resolvers are down; the page answers by view (LAN or tailnet), fails over to the next resolver, names the subnet router a LAN-only target is reached through, and animates the query's path leg by leg (drawn at once, without motion, under prefers-reduced-motion). |
<!-- gen:contents:end -->
