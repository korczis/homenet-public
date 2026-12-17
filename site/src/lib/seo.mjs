// What a search engine and a link preview read on every route, derived from the one route
// layer: the site's preview image (og:image, the same 1200 x 630 card for every route, rendered
// at build time by scripts/build.mjs from the data) and the schema.org BreadcrumbList of the
// breadcrumb the page shows (crumbs() in routes.mjs, the PageHeader). Nothing lists pages here:
// every route's metadata (components/pages/resolve.tsx) and its Page call these functions, and
// scripts/build.mjs refuses an export whose page lacks either. Pure; runs in Node and the browser.
import { canonical, pageUrl, siteUrl } from './links.mjs';
import { plural, summary } from './model.mjs';
import { KINDS, counts } from './routes.mjs';

// The preview image: one file for the whole site, served beside the pages.
export const OG = { file: 'og.png', width: 1200, height: 630 };

// The OpenGraph image entry of every route.
export const ogImage = () => ({
  url: siteUrl(OG.file), width: OG.width, height: OG.height,
  alt: 'homenet: a home network, kept as code', type: 'image/png',
});

// The words the preview card shows, from the data (so the card is as current as the build).
export function ogCard(data, index) {
  const s = summary(data);
  const n = counts(index);
  const entities = Object.values(n).reduce((a, b) => a + b, 0);
  return {
    title: 'A home network, kept as code.',
    facts: [plural(s.hosts, 'machine'), plural(s.links, 'link'), plural(entities, 'entity page'), `${KINDS.length} kinds of entity`],
    footer: siteUrl().replace(/^https:\/\//, '').replace(/\/$/, ''),
  };
}

// The schema.org BreadcrumbList of a page's visible breadcrumb: homenet, then each crumb; the
// last crumb (no href) is the page itself. Null when the page shows no breadcrumb.
export function breadcrumbList(crumbs, file) {
  if (!crumbs.length) return null;
  const items = [{ name: 'homenet', item: pageUrl('overview') },
    ...crumbs.map((c) => ({ name: c.title, item: canonical(c.href || file) }))];
  return {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: items.map((x, i) => ({ '@type': 'ListItem', position: i + 1, ...x })),
  };
}
