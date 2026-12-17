// The post-export completer: it refuses an export that lacks a page of the route table, and
// writes every file that is not a page.
import { describe, expect, it } from 'vitest';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import * as b from '../../scripts/build.mjs';
import { entities } from '../../src/lib/routes.mjs';
import { routeTable } from '../../src/lib/site.mjs';
import { canonical } from '../../src/lib/links.mjs';
import { breadcrumbList, ogImage } from '../../src/lib/seo.mjs';
import { readData } from '../../src/lib/source.mjs';
import { readDocs } from '../../src/lib/docs-source.mjs';

const { data, eco } = readData();
const docs = readDocs('..');
const files = routeTable(entities(data, eco, docs)).map((r) => r.file);

// The head Next.js writes for a page: canonical, OpenGraph with the preview image, the Twitter
// image and the page's JSON-LD.
const image = ogImage().url;
const head = (f) => `<html><head><link rel="canonical" href="${canonical(f)}"/><meta property="og:title" content="${f} · homenet"/>`
  + `<meta property="og:url" content="${canonical(f)}"/><meta property="og:image" content="${image}"/>`
  + `<meta name="twitter:image" content="${image}"/></head><body><script type="application/ld+json">`
  + `${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Thing', url: canonical(f) })}</script></body></html>`;

// A page that shows a breadcrumb, as the PageHeader writes it, with the BreadcrumbList Page writes.
const crumbed = (f, crumbs, list = breadcrumbList(crumbs, f)) => head(f).replace('<body>', '<body>'
  + `<script type="application/ld+json" data-breadcrumbs="true">${JSON.stringify(list)}</script>`
  + `<nav class="mb-5 flex" aria-label="Breadcrumb"><ol><li class="x"><a href="index.html"><svg></svg>homenet</a></li>`
  + crumbs.map((c) => `<li><div>${c.href ? `<a href="${c.href}">${c.title.replace(/&/g, '&amp;')}</a>` : `<span>${c.title.replace(/&/g, '&amp;')}</span>`}</div></li>`).join('')
  + '</ol></nav>');

// A fake export: every page of the route table with its head and nothing else.
function exported() {
  const out = join(mkdtempSync(join(tmpdir(), 'export-')), 'out');
  mkdirSync(out);
  for (const f of files) writeFileSync(join(out, f), head(f));
  return out;
}

describe('build', () => {
  it('writes the sitemap of every page', () => {
    expect(b.sitemap(['index.html', 'dns.html'])).toMatch(/<loc>https:\/\/korczis\.github\.io\/homenet-public\/<\/loc>[\s\S]*dns\.html/);
    expect(() => b.sitemap(['nowhere.html'])).toThrow('not a file of the route table');
  });

  it('completes an export with everything that is not a page', async () => {
    const out = exported();
    const r = await b.build({ out, env: { SITE_COMMIT: 'abc' } });
    expect(r).toMatchObject({ out, pages: files.length, commit: 'abc' });
    for (const f of ['sitemap.xml', 'robots.txt', 'data/search.json', 'api/openapi.json', 'api/health.json', 'api/project.json', 'llms.txt', 'data/homenet.json', 'data/ecosystem.json', 'data/docs.json', 'revision.txt', '.nojekyll']) {
      expect(existsSync(join(out, f)), f).toBe(true);
    }
    expect(readFileSync(join(out, 'revision.txt'), 'utf8')).toBe('abc\n');
    const search = JSON.parse(readFileSync(join(out, 'data/search.json'), 'utf8'));
    expect(search.filter((x) => x.k === 'Document').map((x) => x.h)).toEqual(docs.map((d) => d.file));
    expect(search.find((x) => x.h === docs[0].file).x).toContain(docs[0].text);
    expect(JSON.parse(readFileSync(join(out, 'data/docs.json'), 'utf8')).map((x) => x.slug)).toEqual(docs.map((d) => d.slug));
    const project = JSON.parse(readFileSync(join(out, 'api/project.json'), 'utf8'));
    expect(project.stack.find((x) => x.name === 'next')).toBeDefined();
    expect(project.kinds.find((k) => k.kind === 'doc').count).toBe(docs.length);
    expect(readFileSync(join(out, 'sitemap.xml'), 'utf8').match(/<loc>/g)).toHaveLength(files.length);
    // the preview image: a PNG of the size every page's og:image declares
    const png = readFileSync(join(out, 'og.png'));
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
  });

  it('draws the preview card from the data', () => {
    const tree = b.ogElement({ title: 'T', facts: ['1 machine', '2 links'], footer: 'f' });
    const text = (n) => (typeof n === 'string' ? n : [].concat(n.props.children).map(text).join('|'));
    expect(text(tree)).toBe('homenet|T|1 machine|2 links|f');
  });

  it('publishes install.sh when the data has one', async () => {
    const root = mkdtempSync(join(tmpdir(), 'inst-'));
    mkdirSync(join(root, 'public'));
    for (const f of ['homenet.json', 'ecosystem.json']) cpSync(new URL(`../../../public/${f}`, import.meta.url), join(root, 'public', f));
    const out = exported();
    await b.build({ out, root, env: { SITE_COMMIT: 'x' } });
    expect(existsSync(join(out, 'install.sh'))).toBe(false);
    writeFileSync(join(root, 'public/install.sh'), '#!/bin/sh\necho hi\n');
    await b.build({ out, root, env: { SITE_COMMIT: 'x' } });
    expect(readFileSync(join(out, 'install.sh'), 'utf8')).toBe('#!/bin/sh\necho hi\n');
  });

  it('refuses a page whose head lacks its canonical address, OpenGraph or JSON-LD', async () => {
    const f = 'host-core.html';
    expect(b.headProblems(head(f), f)).toEqual([]);
    expect(b.headProblems('<html></html>', f)).toEqual([`${f}: canonical`, `${f}: og:title`, `${f}: og:url`, `${f}: JSON-LD`]);
    expect(b.headProblems(head(f).replace('"@type":"Thing",', ''), f)).toEqual([`${f}: JSON-LD`]);
    expect(b.headProblems(head(f), 'dns.html')).toEqual(['dns.html: canonical', 'dns.html: og:url', 'dns.html: JSON-LD']);
    const out = exported();
    writeFileSync(join(out, f), head(f).replace(/<meta property="og:title"[^>]*>/, ''));
    await expect(b.build({ out, env: { SITE_COMMIT: 'x' } })).rejects.toThrow(`1 page head(s) incomplete: ${f}: og:title`);
  });

  it('refuses a page without the preview image, or whose BreadcrumbList is not the breadcrumb it shows', async () => {
    const f = 'host-core.html';
    const crumbs = [{ title: 'Machines', href: 'machines.html' }, { title: 'core & co' }];
    expect(b.seoProblems(head(f), f)).toEqual([]);
    expect(b.seoProblems(crumbed(f, crumbs), f)).toEqual([]);
    expect(b.seoProblems(head(f).replace(/<meta property="og:image"[^>]*>/, '').replace(/<meta name="twitter:image"[^>]*>/, ''), f))
      .toEqual([`${f}: og:image`, `${f}: twitter:image`]);
    // another order, another page at the end, not a BreadcrumbList, no list at all
    expect(b.seoProblems(crumbed(f, crumbs, breadcrumbList([...crumbs].reverse(), f)), f)).toEqual([`${f}: BreadcrumbList`]);
    expect(b.seoProblems(crumbed(f, crumbs, breadcrumbList(crumbs, 'dns.html')), f)).toEqual([`${f}: BreadcrumbList`]);
    expect(b.seoProblems(crumbed(f, crumbs, { '@type': 'Thing' }), f)).toEqual([`${f}: BreadcrumbList`]);
    expect(b.seoProblems(crumbed(f, crumbs).replace(/<script type="application\/ld\+json" data-breadcrumbs[\s\S]*?<\/script>/, ''), f)).toEqual([`${f}: BreadcrumbList`]);
    const out = exported();
    writeFileSync(join(out, f), head(f).replace(/<meta property="og:image"[^>]*>/, ''));
    await expect(b.build({ out, env: { SITE_COMMIT: 'x' } })).rejects.toThrow(`1 page head(s) incomplete: ${f}: og:image`);
  });

  it('refuses an export that lacks a page, from the command line too', async () => {
    const out = exported();
    const log = [];
    const err = [];
    expect(await b.main(['--out', out], { log: (m) => log.push(m), err: (m) => err.push(m) })).toBe(0);
    expect(log[0]).toMatch(/completed the export of \d{3} pages/);
    const bare = join(mkdtempSync(join(tmpdir(), 'export-')), 'out');
    expect(b.missingPages(bare, ['index.html'])).toEqual(['index.html']);
    expect(await b.main(['--out', bare], { log: (m) => log.push(m), err: (m) => err.push(m) })).toBe(1);
    expect(err[0]).toMatch(/the export lacks \d+ page\(s\): index\.html/);
    expect(await b.main([], { log: () => {}, err: (m) => err.push(m) })).toBeTypeOf('number');
  });
});
