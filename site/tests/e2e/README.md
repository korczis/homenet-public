---
title: e2e
description: Playwright tests of every page in a real browser - filters, deep links, maximize and Escape, simulators.
audience: developers and CI
---

# site/tests/e2e/

`site.spec.mjs` opens every page, clicks every control, reloads deep links and checks they round-trip,
maximizes every frame and restores it with Escape. Locally it collects V8 coverage of every
first-party module the site serves, and `scripts/e2e-coverage.mjs` refuses any line no test ran:
browser modules count only what the browser ran, shared modules (`src/lib/`) what the browser
and the unit suite ran together; every `c8 ignore` is printed with its reason on each run. With `BASE_URL` it runs the same checks against the
live site and, with `EXPECT_COMMIT`, checks the served commit.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`fixtures.mjs`](fixtures.mjs) | A `page` that records V8 coverage of our own client modules (local runs only) and fails the test on any console error or uncaught exception. |
| [`routes.spec.mjs`](routes.spec.mjs) | Every route of the site in a real browser: each entity page and catalogue loads without an error and mounts every component; the charts navigate when clicked; tables filter and sort; the global search works from the keyboard and the mouse; a newer build is announced. |
| [`site.spec.mjs`](site.spec.mjs) | Every page in a real browser: real clicks on filters, selects and the graph canvas, deep links reloaded and compared, every frame maximized and restored with Escape. |
<!-- gen:contents:end -->
