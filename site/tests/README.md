---
title: tests
description: Unit tests for the scripts and the model, and end-to-end tests in a real browser.
audience: developers and CI
---

# site/tests/

| Folder | Runner | Covers |
| --- | --- | --- |
| [`unit/`](unit/) | Vitest, V8 coverage | `src/`, `scripts/`, `mcp/`, `app/` and every server component: 100% of lines |
| [`e2e/`](e2e/) | Playwright, Chromium | every route with real clicks; every client component (`*.client.tsx`): 100% of lines; also runs against production with `BASE_URL` |

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`e2e/`](e2e/README.md) | Playwright tests of every route in a real browser - the shell, every entity page, charts, tables, search, maximize and Escape. |
| [`unit/`](unit/README.md) | Vitest tests of the model, the route table, every script, and every server component rendered through every route. |
<!-- gen:contents:end -->
