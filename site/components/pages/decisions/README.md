---
title: decisions
description: The explorer of every ADR and consensus round on the Decisions page, with the verdicts chart.
audience: developers changing the Decisions page
---

# components/pages/decisions/

The interactive parts of the Decisions page (`../Decisions.tsx`).

- `Explorer.client.tsx` draws the verdicts per round and lists every ADR and every consensus
  round as Flowbite accordions, each readable inline. A bar, the verdict select or a verdict
  badge keeps the voices that gave that verdict; the status select keeps the ADRs of one
  status. Its address keys are `verdict`, `status`, `adr` and `round`; `adr` and `round` open
  the record and scroll to it, so every record is a link.
- `model.ts` reads each voice into its verdict buckets (`verdictTally()` in
  `src/lib/model.mjs` decides the bucket) and builds the chart's option.

`tests/e2e/decisions.spec.mjs` drives the explorer; `tests/unit/story-views.test.mjs` checks
the model.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`Explorer.client.tsx`](Explorer.client.tsx) | The Decisions explorer: the verdicts per round (a stacked bar chart), every ADR and every consensus round readable inline in Flowbite accordions, and the filters that tie them together. |
| [`model.ts`](model.ts) | The Decisions page's model: every ADR and consensus round as the explorer shows them, each voice with the verdict buckets its verdicts fall into (src/lib/model.mjs verdictTally decides the bucket), and the ECharts option of the verdicts per round. |
<!-- gen:contents:end -->
