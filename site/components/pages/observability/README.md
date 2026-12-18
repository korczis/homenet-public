---
title: observability
description: The "break a part" simulator, the alert filter and the charts of the Observability page.
audience: developers changing the Observability page
---

# components/pages/observability/

The interactive parts of the Observability page (`../Observability.tsx`). Everything runs in the
browser from the props the page hands over; there is no server.

- `Simulator.client.tsx` is the hero: the monitoring pipeline in layers from the top down, its
  lines routed round the parts by ELK at build time (`scripts/elk-layout.mjs`), a part or a machine
  to break, the clock (Play, or the slider) and the timeline of what goes silent and when who
  gets paged. Watch lines carry a label only while their part is chosen. Its address keys are
  `break`, `part`, `hold` and `at`.
- `timeline.ts` is the pure model behind it: `pipelineImpact()` says who finds out; the timings
  (scrape, group wait, the watchdog's checks and heartbeat) come from the repository's own
  configuration, and the reader picks how long a rule holds. The server uses it for the "Every
  failure at a glance" table.
- `Alerts.client.tsx` draws the rules per group and severity and filters the rules table by
  severity (`severity` in the address, the select, or a bar).
- `Charts.client.tsx` draws the machines by a chosen grouping (`by`), the operating systems,
  the coverage per role and the probes; a bar of a role opens the role's page.
- `charts.ts` builds the ECharts options of both, as pure functions of the props and the theme.

`tests/e2e/observability.spec.mjs` drives every view in a real browser;
`tests/unit/story-views.test.mjs` checks the timeline and the options.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`Alerts.client.tsx`](Alerts.client.tsx) | The alert rules by group and severity, and the rules table they filter: the select, the address (?severity=) and a bar of the chart all choose one severity; the same bar again, or "all", clears it. |
| [`Charts.client.tsx`](Charts.client.tsx) | The four charts of what is watched: machines by a chosen grouping (parameter `by` in the URL), operating systems and architectures, agent and paging coverage per role, and the external probes. |
| [`charts.ts`](charts.ts) | ECharts options of the Observability page's charts, pure functions of the props the server derives and the theme tokens, so the browser and the unit tests build the same option. |
| [`Simulator.client.tsx`](Simulator.client.tsx) | The hero of the Observability page: break a part of the monitoring pipeline and watch who finds out. |
| [`timeline.ts`](timeline.ts) | The "break a part" simulator's model: what a failure silences, in which order, and when who gets paged. |
<!-- gen:contents:end -->
