---
title: shell
description: "The Flowbite Pro admin shell: navbar with search and theme toggle, sidebar drawer, page header with breadcrumb, pager, footer and freshness banner."
audience: developers changing the chrome around every page
---

# components/shell/

Adapted from the Flowbite Pro Next.js admin dashboard. The root layout (`app/layout.tsx`)
places the navbar, the sidebar and the main column with the footer; a page renders its header,
body and pager through `Page.tsx`. The sidebar marks the current page from the address
(`activeOf` in `src/lib/site.mjs`).

## Contents

<!-- gen:contents:begin -->
| Entry | What it is |
|---|---|
| [`Footer.tsx`](Footer.tsx) | The footer: a sitemap of every story page and catalogue (with counts) and the machine-readable surfaces, then the data source, the commit the site was built from, and the licence. |
| [`Freshness.client.tsx`](Freshness.client.tsx) | Freshness: when the site is rebuilt while a page is open, say so and offer the new build. |
| [`Navbar.client.tsx`](Navbar.client.tsx) | The Flowbite Pro navbar: the sidebar toggles (a drawer on a phone, collapse to icons on a desktop), the logo, the global search, the source link and the theme toggle. |
| [`Page.tsx`](Page.tsx) | One page inside the shell: its schema.org description, the page header with the breadcrumb (left out when the page's own hero carries the h1: `header: false` in PAGES) and the same breadcrumb as a schema.org BreadcrumbList (src/lib/seo.mjs), the body, and the pager to the previous and next entity of the same kind. |
| [`PageHeader.tsx`](PageHeader.tsx) | The Flowbite Pro page header: breadcrumb (homenet › catalogue › entity), the title with the entity's kind (a link to its catalogue), and the lead (on an entity page, with its glossary terms linked). |
| [`Ready.client.tsx`](Ready.client.tsx) | Marks the page as hydrated (body[data-ready="true"]) once every client component above it has mounted, and every chart and graph among them has loaded its library and drawn (settled() in components/viz/layer.client.ts); the browser tests wait for it. |
| [`Search.client.tsx`](Search.client.tsx) | The global search in the navbar: every page and every entity, from the derived index data/search.json (loaded on first use), ranked by src/lib/search.mjs. "/" or Ctrl/Cmd+K focuses it; arrows move; Enter opens; Escape closes; a click elsewhere closes it. |
| [`Sidebar.client.tsx`](Sidebar.client.tsx) | The Flowbite Pro sidebar (flowbite-react Sidebar, as in the Pro Next.js dashboard): the story pages in their groups, then the catalogue of every entity kind with its count, the machines in a collapsible list, and the source and data links. |
| [`SidebarState.client.tsx`](SidebarState.client.tsx) | The shell's sidebar state, as in the Flowbite Pro Next.js dashboard: collapsed to icons on a desktop, a drawer that opens over the page on a phone. |
<!-- gen:contents:end -->
