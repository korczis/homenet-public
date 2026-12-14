---
title: unit
description: Vitest tests of the model, the HTML and page renderers, and every script.
audience: developers
---

# site/tests/unit/

One file per module. They read the real public data, plus small synthetic graphs for edge cases.
Network access is never used: fetches are injected.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`build.test.mjs`](build.test.mjs) |  |
| [`compare.test.mjs`](compare.test.mjs) |  |
| [`e2e-coverage.test.mjs`](e2e-coverage.test.mjs) |  |
| [`ecosystem.test.mjs`](ecosystem.test.mjs) |  |
| [`helpers.mjs`](helpers.mjs) | A minimal public-repository tree in a temporary directory, built from this checkout's public data and folder READMEs, for tests that must not depend on the private-side export. |
| [`install.test.mjs`](install.test.mjs) |  |
| [`leak-gate.test.mjs`](leak-gate.test.mjs) | Address-shaped fixtures are assembled at run time, so this file passes the gate it tests. |
| [`model.test.mjs`](model.test.mjs) |  |
| [`paths.test.mjs`](paths.test.mjs) |  |
| [`readme.test.mjs`](readme.test.mjs) |  |
| [`render.test.mjs`](render.test.mjs) |  |
| [`serve.test.mjs`](serve.test.mjs) |  |
<!-- gen:contents:end -->
