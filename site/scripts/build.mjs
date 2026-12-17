#!/usr/bin/env node
// Complete the Next.js static export in site/out/ with everything that is not a page: the JSON
// API with its OpenAPI document and llms.txt, the sitemap and robots.txt, the search index, the
// data files, the installer, revision.txt, .nojekyll, the preview image og.png and, last, the
// service worker that precaches all of it (scripts/browser.mjs). Runs after `next build` (`yarn
// build`).
//
//   node scripts/build.mjs [--out DIR]
//
// It refuses an export that lacks a page of the route table (src/lib/site.mjs), so a route the
// data has and the app did not write never ships, and an exported page whose head lacks its
// canonical address, OpenGraph title and url, its schema.org JSON-LD, the site's preview image,
// or the BreadcrumbList of the breadcrumb it shows.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { docIndex, entities, searchIndex } from '../src/lib/routes.mjs';
import { PAGES, routeTable } from '../src/lib/site.mjs';
import { canonical, siteUrl } from '../src/lib/links.mjs';
import { OG, ogCard, ogImage } from '../src/lib/seo.mjs';
import { commitOf, readData, rootOf } from '../src/lib/source.mjs';
import { stackOf } from '../src/lib/api.mjs';
import { readDocs } from '../src/lib/docs-source.mjs';
import { writeApi } from './api.mjs';
import { offline } from './browser.mjs';

export const SITE = resolve(fileURLToPath(new URL('..', import.meta.url)));

// Every address of the site, for search engines.
export function sitemap(files) {
  const urls = files.map((f) => `  <url><loc>${canonical(f)}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

// The files of the route table that the export does not hold.
export function missingPages(out, files) {
  return files.filter((f) => !existsSync(join(out, f)));
}

// What an exported page must carry for search engines and link previews, as "file: what" for
// each thing missing: the canonical address, the OpenGraph title and url, and a schema.org
// JSON-LD description of the same address.
export function headProblems(html, file) {
  const url = canonical(file);
  const first = (re) => (re.exec(html) || [])[1];
  const problems = [];
  if (first(/<link rel="canonical" href="([^"]*)"/) !== url) problems.push('canonical');
  if (!first(/<meta property="og:title" content="([^"]+)"/)) problems.push('og:title');
  if (first(/<meta property="og:url" content="([^"]*)"/) !== url) problems.push('og:url');
  let ld = null;
  try {
    ld = JSON.parse(first(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/));
  } catch {
    ld = null;
  }
  if (!ld || ld['@context'] !== 'https://schema.org' || !ld['@type'] || ld.url !== url) problems.push('JSON-LD');
  return problems.map((p) => `${file}: ${p}`);
}

// The text of HTML, with the five entities React writes decoded.
const text = (html) => html.replace(/<[^>]+>/g, '').replace(/&(amp|lt|gt|quot|#x27);/g, (_, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#x27': "'" })[e]).trim();

// What a link preview and a search engine read beyond the head, as "file: what" for each thing
// missing: the site's preview image (og:image and twitter:image, src/lib/seo.mjs) and, on a page
// that shows a breadcrumb, a schema.org BreadcrumbList with the same names in the same order,
// whose last item is the page itself.
export function seoProblems(html, file) {
  const image = ogImage().url;
  const problems = [];
  if (!html.includes(`<meta property="og:image" content="${image}"/>`)) problems.push('og:image');
  if (!html.includes(`<meta name="twitter:image" content="${image}"/>`)) problems.push('twitter:image');
  const nav = /<nav [^>]*aria-label="Breadcrumb"[^>]*>([\s\S]*?)<\/nav>/.exec(html);
  if (nav) {
    const shown = [...nav[1].matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map((m) => text(m[1]));
    let trail = null;
    try {
      trail = JSON.parse(/<script type="application\/ld\+json" data-breadcrumbs="true">([\s\S]*?)<\/script>/.exec(html)[1]);
    } catch {
      trail = null;
    }
    const items = trail && trail['@type'] === 'BreadcrumbList' ? trail.itemListElement : [];
    if (items.map((x) => x.name).join(' > ') !== shown.join(' > ') || (items.at(-1) || {}).item !== canonical(file)) problems.push('BreadcrumbList');
  }
  return problems.map((p) => `${file}: ${p}`);
}

// The preview card (src/lib/seo.mjs ogCard) as the element tree next/og draws: the hero's
// sentence and the numbers of the data, in the Pro palette of the dark theme.
export function ogElement(card) {
  const div = (style, children) => ({ type: 'div', props: { style: { display: 'flex', ...style }, children } });
  return div({ flexDirection: 'column', justifyContent: 'space-between', width: '100%', height: '100%', padding: 72, background: '#111827', color: '#ffffff' }, [
    div({ fontSize: 36, fontWeight: 700, color: '#a4cafe' }, 'homenet'),
    div({ fontSize: 76, fontWeight: 800, lineHeight: 1.05 }, card.title),
    div({ gap: 20, fontSize: 30, color: '#d1d5db' }, card.facts.map((f) => div({ padding: '10px 22px', borderRadius: 12, background: '#1f2937' }, f))),
    div({ fontSize: 26, color: '#9ca3af' }, card.footer),
  ]);
}

// The preview image as PNG bytes, drawn by next/og (satori and resvg, no browser).
export async function ogPng(card) {
  const { ImageResponse } = await import('next/og.js');
  return Buffer.from(await new ImageResponse(ogElement(card), { width: OG.width, height: OG.height }).arrayBuffer());
}

export async function build({ out = join(SITE, 'out'), root = rootOf(SITE), env = process.env } = {}) {
  const { data, eco, script } = readData(root);
  const built = { schema: data.schema, commit: commitOf(env, root) };
  const docs = readDocs(root);
  const index = entities(data, eco, docs);
  const files = routeTable(index).map((r) => r.file);
  const missing = missingPages(out, files);
  if (missing.length) throw new Error(`the export lacks ${missing.length} page(s): ${missing.slice(0, 5).join(', ')}`);
  const heads = files.flatMap((f) => {
    const html = readFileSync(join(out, f), 'utf8');
    return [...headProblems(html, f), ...seoProblems(html, f)];
  });
  if (heads.length) throw new Error(`${heads.length} page head(s) incomplete: ${heads.slice(0, 5).join(', ')}`);
  mkdirSync(join(out, 'data'), { recursive: true });
  writeFileSync(join(out, 'sitemap.xml'), sitemap(files));
  writeFileSync(join(out, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${siteUrl('sitemap.xml')}\n`);
  writeFileSync(join(out, 'data/search.json'), `${JSON.stringify(searchIndex(index, PAGES))}\n`);
  writeFileSync(join(out, 'data/homenet.json'), `${JSON.stringify(data, null, 2)}\n`);
  writeFileSync(join(out, 'data/ecosystem.json'), `${JSON.stringify(eco, null, 2)}\n`);
  // The documents' index: what the browser's tools and the MCP server make document entities of.
  writeFileSync(join(out, 'data/docs.json'), `${JSON.stringify(docIndex(docs), null, 2)}\n`);
  writeApi(out, data, eco, built, { docs, stack: stackOf(JSON.parse(readFileSync(join(SITE, 'package.json'), 'utf8'))) });
  writeFileSync(join(out, 'revision.txt'), `${built.commit}\n`);
  if (script !== null) writeFileSync(join(out, 'install.sh'), script);
  writeFileSync(join(out, '.nojekyll'), '');
  writeFileSync(join(out, OG.file), await ogPng(ogCard(data, index)));
  const precached = offline(out, built.commit);
  return { out, pages: files.length, commit: built.commit, precached };
}

export async function main(argv, { log = console.log, err = console.error } = {}) {
  const i = argv.indexOf('--out');
  try {
    const result = await build(i >= 0 ? { out: resolve(argv[i + 1]) } : {});
    log(`completed the export of ${result.pages} pages in ${result.out} (commit ${result.commit})`);
    return 0;
  } catch (e) {
    err(`build: ${e.message}`);
    return 1;
  }
}

/* c8 ignore next 3 -- CLI entry; main() is what the tests run */
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; });
}
