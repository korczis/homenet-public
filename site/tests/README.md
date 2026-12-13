---
title: tests
description: Unit tests for the scripts and the model, and end-to-end tests in a real browser.
audience: developers and CI
---

# site/tests/

| Folder | Runner | Covers |
| --- | --- | --- |
| [`unit/`](unit/) | Vitest, V8 coverage | `src/lib/`, `scripts/`: 100% of lines |
| [`e2e/`](e2e/) | Playwright, Chromium | every page with real clicks; `src/client/`: 100% of lines; also runs against production with `BASE_URL` |

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`e2e/`](e2e/README.md) | Playwright tests of every page in a real browser - filters, deep links, maximize and Escape, simulators. |
| [`unit/`](unit/README.md) | Vitest tests of the model, the HTML and page renderers, and every script. |
<!-- gen:contents:end -->
