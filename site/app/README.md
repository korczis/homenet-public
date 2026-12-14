---
title: app
description: "The Next.js routes: the root layout with the Flowbite Pro shell, the index, every other route as a flat X.html, and the 404 page."
audience: developers changing the shell or the routing
---

# app/

The App Router of the static export (`output: 'export'`, base path `/homenet-public`).

- `layout.tsx` is the root layout. It holds the Pro admin shell around every page (navbar,
  sidebar drawer, main column, footer), the theme script that runs before the first paint,
  and the site-wide metadata.
- `page.tsx` exports `index.html`, the Overview.
- `[page]/page.tsx` exports every other route of the route table as `X.html`, with its metadata.
- `not-found.tsx` is `404.html`.
- `globals.css` is the Tailwind 4 entry, with the flowbite-react plugin, the frame styles and
  the Markdown styles.

See [`../CONVENTIONS.md`](../CONVENTIONS.md).

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`[page]/`]([page]/README.md) | The one dynamic route that exports every story page, catalogue and entity page as a flat X.html. |
| [`globals.css`](globals.css) |  |
| [`layout.tsx`](layout.tsx) | The root layout: the Flowbite Pro admin shell around every page (fixed navbar, sidebar drawer, main column with the footer), the theme script that runs before the first paint, the WebMCP tools and the offline service worker of every page, and the site-wide metadata. |
| [`not-found.tsx`](not-found.tsx) | The 404 page (404.html on GitHub Pages, served for an unknown address at any depth; the root layout's DEPTH script gives it the base): what was asked for is not here; the search and the sidebar still lead everywhere. |
| [`page.tsx`](page.tsx) | The index route (index.html): the Overview story page. |
<!-- gen:contents:end -->
