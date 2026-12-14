#!/usr/bin/env node
// Build the static site into site/dist/ from public/homenet.json and public/ecosystem.json.
//
//   node scripts/build.mjs [--out DIR]
//
// Pages are rendered here (src/lib/pages.mjs); our own client modules are copied unbundled
// (so the browser coverage maps to source lines); third-party libraries are bundled once into
// dist/vendor/ and reached through an import map; Tailwind + Flowbite compile dist/css/site.css.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build as esbuild } from 'esbuild';
import { marked } from 'marked';
import { assertSchema } from '../src/lib/model.mjs';
import { PAGES, PAGES_URL, bodies, shell } from '../src/lib/pages.mjs';
import { KINDS, KIND, COMPOSE, entities, crumbs, pager, searchIndex, counts, catalogue } from '../src/lib/routes.mjs';
import { renderSections } from '../src/lib/components.mjs';
import { apiPage } from '../src/lib/apipage.mjs';
import { writeApi } from './api.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
export const SITE = resolve(HERE, '..');
export const ROOT = resolve(SITE, '..');

export const VENDOR = {
  echarts: "export * from 'echarts';",
  cytoscape: "export { default } from 'cytoscape';",
  p5: "export { default } from 'p5';",
  mermaid: "export { default } from 'mermaid';",
  marked: "export * from 'marked';",
  flowbite: "export * from 'flowbite';",
};

export function commitOf(env = process.env, cwd = ROOT) {
  if (env.SITE_COMMIT || env.GITHUB_SHA) return env.SITE_COMMIT || env.GITHUB_SHA;
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return 'unknown';
  }
}

export function readData(root = ROOT) {
  const data = assertSchema(JSON.parse(readFileSync(join(root, 'public/homenet.json'), 'utf8')));
  const eco = JSON.parse(readFileSync(join(root, 'public/ecosystem.json'), 'utf8'));
  const installer = join(root, 'public/install.sh');
  const script = existsSync(installer) ? readFileSync(installer, 'utf8') : null;
  return { data, eco, script };
}

// The schema.org description of an entity page.
function jsonld(e, url) {
  const type = { host: 'Thing', repo: 'SoftwareSourceCode', adr: 'CreativeWork', round: 'Event', tool: 'SoftwareApplication' }[e.kind] || 'Thing';
  return { '@context': 'https://schema.org', '@type': type, name: e.title, description: e.lead, url, isPartOf: { '@type': 'WebSite', name: 'homenet', url: PAGES_URL } };
}

// Pure: every page's HTML, keyed by file name: the story pages, one catalogue per entity kind,
// and one page per entity, each composed from data-driven components (src/lib/routes.mjs).
export function renderPages(data, eco, built, script = null) {
  const index = entities(data, eco);
  const b = { ...bodies(data, eco, (md) => marked.parse(md), script), api: apiPage(data) };
  const base = { counts: counts(index), hosts: [...index.values()].filter((e) => e.kind === 'host'), activeKind: null, activeId: null };
  const pages = PAGES.map((pg) => [pg.file, shell(pg, b[pg.id], { built, nav: base })]);
  const catalogues = KINDS.map((k) => [k.index, shell(
    { id: 'catalogue', module: 'catalogue', file: k.index, title: k.plural, lead: k.lead, crumbs: [{ title: k.plural }] },
    renderSections([catalogue(index, k.kind)]),
    { built, nav: { ...base, activeKind: k.kind } },
  )]);
  const details = [...index.values()].map((e) => [e.file, shell(
    { id: 'entity', module: 'entity', entity: `${e.kind}:${e.id}`, file: e.file, title: e.title, lead: e.lead, kindLabel: KIND[e.kind].label, crumbs: crumbs(e), pager: pager(index, e), jsonld: jsonld(e, `${PAGES_URL}${e.file}`) },
    renderSections(COMPOSE[e.kind](e, data, index, eco)),
    { built, nav: { ...base, activeKind: e.kind, activeId: e.id } },
  )]);
  return Object.fromEntries([...pages, ...catalogues, ...details]);
}

// Every address of the site, for search engines.
export function sitemap(files) {
  const urls = files.map((f) => `  <url><loc>${PAGES_URL}${f === 'index.html' ? '' : f}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export async function bundleVendor(out) {
  const entries = join(SITE, '.build/entries');
  mkdirSync(entries, { recursive: true });
  const entryPoints = {};
  for (const [name, src] of Object.entries(VENDOR)) {
    writeFileSync(join(entries, `${name}.mjs`), `${src}\n`);
    entryPoints[name] = join(entries, `${name}.mjs`);
  }
  await esbuild({
    entryPoints,
    bundle: true,
    format: 'esm',
    splitting: true,
    minify: true,
    outdir: join(out, 'vendor'),
    outExtension: { '.js': '.mjs' },
    chunkNames: 'chunks/[name]-[hash]',
    nodePaths: [join(SITE, 'node_modules')],
    logLevel: 'error',
    legalComments: 'linked',
  });
}

export function compileCss(out) {
  execFileSync(join(SITE, 'node_modules/.bin/tailwindcss'), [
    '-c', join(SITE, 'tailwind.config.cjs'), '-i', join(SITE, 'src/styles.css'),
    '-o', join(out, 'css/site.css'), '--minify',
  ], { cwd: SITE, stdio: ['ignore', 'ignore', 'pipe'] });
}

export async function build({ out = join(SITE, 'dist'), root = ROOT, env = process.env, assets = true } = {}) {
  const { data, eco, script } = readData(root);
  const built = { schema: data.schema, commit: commitOf(env, root) };
  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, 'data'), { recursive: true });
  const rendered = renderPages(data, eco, built, script);
  for (const [file, html] of Object.entries(rendered)) {
    writeFileSync(join(out, file), html);
  }
  writeFileSync(join(out, 'sitemap.xml'), sitemap(Object.keys(rendered)));
  writeFileSync(join(out, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${PAGES_URL}sitemap.xml\n`);
  writeFileSync(join(out, 'data/search.json'), `${JSON.stringify(searchIndex(entities(data, eco), PAGES))}\n`);
  writeFileSync(join(out, 'data/homenet.json'), `${JSON.stringify(data, null, 2)}\n`);
  writeFileSync(join(out, 'data/ecosystem.json'), `${JSON.stringify(eco, null, 2)}\n`);
  writeApi(out, data, eco, built);
  writeFileSync(join(out, 'revision.txt'), `${built.commit}\n`);
  if (script !== null) writeFileSync(join(out, 'install.sh'), script);
  writeFileSync(join(out, '.nojekyll'), '');
  mkdirSync(join(out, 'js/lib'), { recursive: true });
  cpSync(join(SITE, 'src/lib/model.mjs'), join(out, 'js/lib/model.mjs'));
  cpSync(join(SITE, 'src/lib/routes.mjs'), join(out, 'js/lib/routes.mjs'));
  cpSync(join(SITE, 'src/client'), join(out, 'js/client'), { recursive: true });
  if (assets) {
    await bundleVendor(out);
    compileCss(out);
  }
  return { out, pages: Object.keys(rendered).length, commit: built.commit };
}

export async function main(argv, { log = console.log } = {}) {
  const i = argv.indexOf('--out');
  const result = await build(i >= 0 ? { out: resolve(argv[i + 1]) } : {});
  log(`built ${result.pages} pages into ${result.out} (commit ${result.commit})`);
  return 0;
}

/* c8 ignore next 3 -- CLI entry; main() is what the tests run */
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; });
}
