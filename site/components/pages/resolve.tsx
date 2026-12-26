// Every route of the site, resolved from its slug: the page's metadata (title, lead, breadcrumb,
// kind, pager, schema.org description) and its body. One table (routeTable in src/lib/site.mjs)
// gives the routes; this file says what each kind of route shows. A story page is the
// component named by its id in STORY; an entity's schema.org type is its kind's `schema`.
import type { ReactNode } from 'react';
import { crumbs, KIND, pager, withTerms } from '../../src/lib/routes.mjs';
import { pageById } from '../../src/lib/site.mjs';
import { canonical, siteUrl } from '../../src/lib/links.mjs';
import { ogImage } from '../../src/lib/seo.mjs';
import { site, type Site } from '../../src/data';
import type { PageMeta } from '../shell/Page';
import { Agents } from './Agents';
import { Features } from './Features';
import { Api } from './Api';
import { Catalogue } from './Catalogue';
import { Compare } from './Compare';
import { Decisions } from './Decisions';
import { Doc, docMeta } from './docs/Doc';
import { Docs } from './docs/Docs';
import { Dns } from './Dns';
import { Ecosystem } from './Ecosystem';
import { Entity } from './Entity';
import { Install } from './Install';
import { Measured } from './Measured';
import { Network } from './Network';
import { Observability } from './Observability';
import { Overview } from './Overview';
import { Query } from './Query';
import { Tooling } from './Tooling';
import { Topology } from './Topology';

export const STORY: Record<string, (p: { site: Site }) => ReactNode> = {
  overview: Overview, network: Network, topology: Topology, measured: Measured, dns: Dns, observability: Observability,
  decisions: Decisions, tooling: Tooling, compare: Compare, ecosystem: Ecosystem, docs: Docs, install: Install, api: Api,
  query: Query, agents: Agents, features: Features,
};

const webPage = (title: string, lead: string, file: string) => ({
  '@context': 'https://schema.org', '@type': 'WebPage', name: `${title} · homenet`, description: lead, url: canonical(file),
});

export function resolve(slug: string): { meta: PageMeta; body: ReactNode } {
  const s = site();
  type Route = { type: string; slug: string; id: string; kind: string; key: string };
  const route = (s.routes as unknown as Route[]).find((r) => r.slug === slug);
  if (!route) throw new Error(`no route for "${slug}"`);
  if (route.type === 'page') {
    const p = pageById(route.id)!;
    const Body = STORY[p.id];
    if (!Body) throw new Error(`story page "${p.id}" has no component: add it to STORY in components/pages/resolve.tsx`);
    return {
      meta: {
        file: p.file, title: p.title, lead: p.lead, crumbs: [{ title: p.title }], header: p.header !== false,
        jsonld: webPage(p.title, p.lead, p.file),
      },
      body: <Body site={s} />,
    };
  }
  if (route.type === 'catalogue') {
    const k = KIND[route.kind];
    return {
      meta: { file: k.index, title: k.plural, lead: k.lead, leadCs: k.leadCs, crumbs: [{ title: k.plural }], jsonld: webPage(k.plural, k.lead, k.index) },
      body: <Catalogue site={s} kind={route.kind} />,
    };
  }
  const e = s.index.get(route.key);
  // A document is an entity whose body is the rendered Markdown.
  if (e.kind === 'doc') return { meta: docMeta(s, e.id), body: <Doc site={s} slug={e.id} /> };
  const { prev, next } = pager(s.index, e);
  const link = (x: { file: string; title: string } | null) => (x ? { file: x.file, title: x.title } : null);
  return {
    meta: {
      file: e.file, title: e.title, lead: e.lead, leadCs: e.leadCs, leadAside: e.leadAside, crumbs: crumbs(e), kindLabel: KIND[e.kind].label,
      leadTerms: withTerms(e.lead, s.data.glossary || [], e.kind === 'term' ? e.id : undefined),
      pager: { prev: link(prev), next: link(next) },
      jsonld: { '@context': 'https://schema.org', '@type': KIND[e.kind].schema, name: e.title, description: e.lead, url: canonical(e.file), isPartOf: { '@type': 'WebSite', name: 'homenet', url: siteUrl() } },
    },
    body: <Entity site={s} entity={e} />,
  };
}

// The Next.js metadata of a route: the title as the old site had it, the description, the
// canonical address, OpenGraph and the Twitter card, both with the site's preview image.
export function metadataOf(meta: PageMeta) {
  const url = canonical(meta.file);
  const image = ogImage();
  return {
    title: { absolute: `${meta.title} · homenet` },
    description: meta.lead,
    alternates: { canonical: url },
    openGraph: { type: 'website', siteName: 'homenet', title: `${meta.title} · homenet`, description: meta.lead, url, images: [image] },
    twitter: { card: 'summary_large_image', title: `${meta.title} · homenet`, description: meta.lead, images: [image.url] },
  };
}
