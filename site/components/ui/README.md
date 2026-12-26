---
title: ui
description: "Flowbite Pro primitives: card, grid, stat card, badge, note, button, button group, table, link, accordion and the icon set."
audience: developers building a page
---

# components/ui/

Server components with the Pro class lists: a white (dark: gray-800) card with the Pro padding
scale, the KPI stat card, badges and status notes in the Flowbite tones, the buttons (a
variant and a size), the table with its rows and cells, the text link, and the inline SVG
icons of the sidebar and the shell; the button group and the accordion item are client parts.
This is the one place those class lists are written: `tests/unit/ui-layer.test.mjs` refuses
them anywhere else.

Mobile first: below `sm:` every button is a 44 px tap target with 16 px text, and a link that
stands alone (`<A cta>`, the `TAP` class: a call to action, a crumb, a footer entry) is 44 px
tall; a link inside a sentence keeps its line (WCAG 2.5.8 inline exception). Tables, notes and
stat notes are 16 px on a phone. `tests/e2e/phone.spec.mjs` measures it at 390 px.

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`Accordion.client.tsx`](Accordion.client.tsx) | The Flowbite Pro accordion item, the one place its class lists live: a heading button that opens and closes its body (aria-expanded, aria-controls), the body in the static markup and hidden while closed. |
| [`Bi.tsx`](Bi.tsx) | Bilingual reader text. |
| [`Button.tsx`](Button.tsx) | The Flowbite Pro button, the one place its class lists live: a variant (primary, alternative, icon, danger) and a size. |
| [`ButtonGroup.client.tsx`](ButtonGroup.client.tsx) | The Flowbite Pro button group: one choice of several, the chosen one in the primary tone and pressed (aria-pressed). |
| [`Card.tsx`](Card.tsx) | The Flowbite Pro card: a white (dark: gray-800) surface with the Pro padding scale, an optional title (text-xl bold; a link when it has an href) and subtitle. |
| [`Icon.tsx`](Icon.tsx) | The site's icons: Heroicons (solid, 20 px) paths, as the Flowbite Pro admin dashboard uses them. |
| [`Link.tsx`](Link.tsx) | The one text link of the site, in the Flowbite Pro link style: an entity page (data-entity="kind:id"), a page, an anchor or a URL. |
| [`Stat.tsx`](Stat.tsx) | The Flowbite Pro KPI card: a large tabular number, its label, an optional note; a link when it leads to the page that explains the number. |
| [`Table.tsx`](Table.tsx) | The Flowbite Pro table, the one place its class lists live: a scrolling frame, the gray head row, and the body with its dividers. |
| [`Tone.tsx`](Tone.tsx) | Badges and status boxes in the Flowbite tones; one primary accent (Tailwind blue, as in Pro). |
<!-- gen:contents:end -->
