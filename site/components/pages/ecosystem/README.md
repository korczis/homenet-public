---
title: ecosystem
description: The client components of the Ecosystem page.
audience: developers changing the Ecosystem page
---

# components/pages/ecosystem/

The interactive parts of the Ecosystem page (`../Ecosystem.tsx`), whose data is
`public/ecosystem.json` as `scripts/ecosystem.mjs` derives it from a scan of the owner's
workspace (rule `project.ecosystem-derived`).

- `EcoGraph.client.tsx`: homenet in the middle, every related repository on a ring by its
  distance from it; the relation filter keeps its kinds in the address (`?rel=`), and a click on a
  repository lights up its card.
- `Languages.client.tsx`: the primary languages of the owner's public repositories.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`EcoGraph.client.tsx`](EcoGraph.client.tsx) | The relation graph of the Ecosystem page: homenet in the middle, the repositories it touches around it and the rest as a frame, each at its side (ringLayout in src/lib/model.mjs, framed in graph-preset.mjs) and with its whole name, drawn by the viz layer's graph component. |
| [`Languages.client.tsx`](Languages.client.tsx) | The primary languages of the owner's public repositories, as the forges report them: one horizontal bar per language, drawn by ECharts through the layer. |
<!-- gen:contents:end -->
