#!/usr/bin/env node
// Complete the Next.js static export in site/out/ with everything that is not a page: the JSON
// API with its OpenAPI document and llms.txt, the sitemap and robots.txt, the search index, the
// data files, the installer, revision.txt, .nojekyll and, last, the service worker that precaches
// all of it (scripts/browser.mjs). Runs after `next build` (`yarn build`).
//
//   node scripts/build.mjs [--out DIR]
//
// It refuses an export that lacks a page of the route table (src/lib/site.mjs), so a route the
// data has and the app did not write never ships, and an exported page whose head lacks its
// canonical address, OpenGraph title and url or its schema.org JSON-LD.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { docIndex, entities, searchIndex } from '../src/lib/routes.mjs';
import { PAGES, routeTable } from '../src/lib/site.mjs';
import { canonical, siteUrl } from '../src/lib/links.mjs';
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

export function build({ out = join(SITE, 'out'), root = rootOf(SITE), env = process.env } = {}) {
  const { data, eco, script } = readData(root);
  const built = { schema: data.schema, commit: commitOf(env, root) };
  const docs = readDocs(root);
  const index = entities(data, eco, docs);
  const files = routeTable(index).map((r) => r.file);
  const missing = missingPages(out, files);
  if (missing.length) throw new Error(`the export lacks ${missing.length} page(s): ${missing.slice(0, 5).join(', ')}`);
  const heads = files.flatMap((f) => headProblems(readFileSync(join(out, f), 'utf8'), f));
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
  const precached = offline(out, built.commit);
  return { out, pages: files.length, commit: built.commit, precached };
}

export function main(argv, { log = console.log, err = console.error } = {}) {
  const i = argv.indexOf('--out');
  try {
    const result = build(i >= 0 ? { out: resolve(argv[i + 1]) } : {});
    log(`completed the export of ${result.pages} pages in ${result.out} (commit ${result.commit})`);
    return 0;
  } catch (e) {
    err(`build: ${e.message}`);
    return 1;
  }
}

/* c8 ignore next 3 -- CLI entry; main() is what the tests run */
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
