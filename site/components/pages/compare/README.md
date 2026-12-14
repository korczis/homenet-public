---
title: compare
description: The market chart and its category filter on the How it compares page.
audience: developers changing the How it compares page
---

# components/pages/compare/

The interactive part of the How it compares page (`../Compare.tsx`).

- `Market.client.tsx` draws the tools per category and filters the market table by category
  (`category` in the address, the select, or a bar; the same bar again clears it).
- `charts.ts` builds the chart's option, a pure function of the categories and the theme.

`tests/e2e/compare.spec.mjs` drives the filter and checks the page at a phone's width.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`charts.ts`](charts.ts) | The ECharts option of the market chart: tools per category as horizontal bars, the largest category on top; the chosen category stays opaque. |
| [`Market.client.tsx`](Market.client.tsx) | The market, tool by tool: the tools per category (bars) and the table they filter. |
<!-- gen:contents:end -->
