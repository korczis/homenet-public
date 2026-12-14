---
title: install
description: The copy button and the step-by-step walk through the installer on the Install page.
audience: developers changing the Install page
---

# components/pages/install/

The interactive parts of the Install page (`../Install.tsx`).

- The copy button of the one line that joins a machine is shared with the landing page, so it
  lives in `../../sections/Copy.client.tsx`. Where the browser refuses the clipboard, it selects
  the line instead and says so.
- `Walk.client.tsx` walks the steps one at a time (a click, Previous / Next, or `step` in the
  address) and lights up the installer lines that do the chosen step.
- `lines.ts` splits the highlighted installer into lines and finds each step's lines, from the
  line that announces the step to the line before the next one.

`tests/e2e/install.spec.mjs` drives both, the clipboard fallback and a phone's width included.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`lines.ts`](lines.ts) | The installer as the Install page walks it: the highlighted tokens of src/lib/model.mjs shellTokens() split into lines, and each step with the lines that do it (from the line that announces the step to the line before the next one). |
| [`Walk.client.tsx`](Walk.client.tsx) | The steps of joining, walked one at a time: a step (clicked, Previous / Next, or ?step=N) lights up the installer lines that do it and scrolls them into view. |
<!-- gen:contents:end -->
