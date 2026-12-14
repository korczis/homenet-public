// The one link layer (src/lib/links.mjs): a story page by its id, any other route file checked
// against the route table (exactly while the build renders, by shape in the browser), an
// entity's file that throws on a miss, one canonical() on the deployment's address, and no
// component, library or script that writes an internal address by hand, builds an absolute one
// on PAGES_URL, or reads an entity's .file directly.
import { afterEach, describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { canonical, entityFile, fileHref, pageHref, pageUrl, siteUrl, linkTo, file } from '../../src/lib/links.mjs';
import { PAGES_URL } from '../../src/lib/deploy.mjs';
import * as routes from '../../src/lib/routes.mjs';

const SITE = new URL('../../', import.meta.url).pathname;
const KEY = Symbol.for('homenet.routeFiles');
const saved = globalThis[KEY];
afterEach(() => { globalThis[KEY] = saved; });

describe('pageHref', () => {
  it('gives a story page its file and a query without empty values', () => {
    expect(pageHref('overview')).toBe('index.html');
    expect(pageHref('network', { node: 'core', none: '', gone: null, nothing: undefined, empty: [] })).toBe('network.html?node=core');
    expect(pageHref('network', { stop: ['a', 'b'], cut: 'a--b' })).toBe('network.html?stop=a%2Cb&cut=a--b');
    expect(pageHref('dns', new URLSearchParams('target=nas&client='))).toBe('dns.html?target=nas');
    expect(pageHref('dns', {})).toBe('dns.html');
  });

  it('refuses a page that does not exist', () => {
    expect(() => pageHref('nowhere')).toThrow('pageHref: no story page "nowhere"');
  });
});

describe('fileHref', () => {
  it('checks a file exactly against the route table the build publishes', () => {
    globalThis[KEY] = new Set(['machines.html', 'host-core.html']);
    expect(fileHref('host-core.html', { tab: 1 })).toBe('host-core.html?tab=1');
    expect(() => fileHref('host-nowhere.html')).toThrow('"host-nowhere.html" is not a file of the route table');
  });

  it('checks the shape of a route where no table is loaded (the browser)', () => {
    globalThis[KEY] = undefined;
    expect(fileHref('index.html')).toBe('index.html');
    expect(fileHref('machines.html')).toBe('machines.html');
    expect(fileHref('host-anything.html')).toBe('host-anything.html');
    expect(fileHref('docs-publishing.html')).toBe('docs-publishing.html');
    for (const bad of ['nowhere.html', 'gadget-core.html', 'host-core.json']) expect(() => fileHref(bad), bad).toThrow('not a file of the route table');
  });

  it('gives an entity file and throws on an entity the index does not hold', () => {
    const index = new Map([['host:core', { kind: 'host', id: 'core', file: 'host-core.html' }]]);
    expect(entityFile(index, 'host', 'core')).toBe('host-core.html');
    expect(() => entityFile(index, 'host', 'gone')).toThrow('entityFile: no host "gone" in the entity index');
  });

  it('makes absolute addresses on the deployment\'s PAGES_URL only', () => {
    globalThis[KEY] = undefined;
    expect(canonical('index.html')).toBe(PAGES_URL);
    expect(canonical('dns.html')).toBe(`${PAGES_URL}dns.html`);
    expect(canonical('index.html', { q: 1 })).toBe(`${PAGES_URL}?q=1`);
    expect(() => canonical('nowhere.html')).toThrow('not a file of the route table');
    expect(pageUrl('overview')).toBe(PAGES_URL);
    expect(pageUrl('network', { from: 'a b' })).toBe(`${PAGES_URL}network.html?from=a+b`);
    expect(siteUrl()).toBe(PAGES_URL);
    expect(siteUrl('api/openapi.json')).toBe(`${PAGES_URL}api/openapi.json`);
    expect(() => siteUrl('dns.html')).toThrow('siteUrl: "dns.html" is a page');
  });

  it('re-exports the entity link and file of routes.mjs', () => {
    expect(linkTo).toBe(routes.linkTo);
    expect(file).toBe(routes.file);
  });
});

// Files that may write a literal X.html, each with its reason: the registries that declare the
// routes, and GitHub Pages' own not-found file.
const GRACE = {
  'src/lib/site.mjs': 'PAGES, the registry of the story pages, declares their files',
  'src/lib/routes.mjs': 'KINDS, the registry of the entity kinds, declares their catalogues',
  'src/lib/links.mjs': 'the link layer itself',
  'scripts/browser.mjs': '404.html is the Pages not-found file, not a route of the table',
  'scripts/serve.mjs': 'a static file server: a folder answers its index.html, a miss the Pages 404.html',
};
// Files that may build on PAGES_URL: the deployment configuration and the link layer.
const ABSOLUTE = new Set(['src/lib/deploy.mjs', 'src/lib/links.mjs']);
// Files that may read an entity's .file: the link layer and the module that derives the files.
const OWNERS = new Set(['src/lib/links.mjs', 'src/lib/routes.mjs']);
const SCANNED = ['components', 'app', 'src', 'scripts', 'mcp'];

const LITERAL = /(["'`])\/?[a-z0-9_-]+\.html\b/;
// An absolute address built by hand on the deployment's root.
const BY_HAND = /\$\{PAGES_URL\}|PAGES_URL\s*\+/;
// The file of an entity read off a lookup: index.get(...).file, (... || {...}).file, ...?.file.
const DIRECT = /\)\s*\??\.file\b/;
const walk = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});
// The lines of code (comments left out) that match a pattern.
function linesOf(text, re) {
  return text.split('\n').map((line, i) => [i + 1, line]).filter(([, line]) => {
    const code = line.trim();
    return !code.startsWith('//') && !code.startsWith('*') && re.test(code);
  }).map(([n]) => n);
}
const literalHrefs = (text) => linesOf(text, LITERAL);
const sources = (root) => SCANNED.flatMap((d) => walk(join(root, d))).filter((p) => /\.(tsx?|mjs)$/.test(p))
  .map((p) => [relative(root, p).split('\\').join('/'), readFileSync(p, 'utf8')]);

// Every violation of the one link layer in a tree, as "file:lines what".
function violations(files) {
  const out = [];
  for (const [rel, text] of files) {
    const lit = literalHrefs(text);
    if (lit.length && !GRACE[rel]) out.push(`${rel}:${lit.join(',')} a literal X.html; use pageHref, fileHref or linkTo`);
    const abs = linesOf(text, BY_HAND);
    if (abs.length && !ABSOLUTE.has(rel)) out.push(`${rel}:${abs.join(',')} an address on PAGES_URL by hand; use canonical, pageUrl or siteUrl`);
    const direct = linesOf(text, DIRECT);
    if (direct.length && !OWNERS.has(rel)) out.push(`${rel}:${direct.join(',')} an entity's .file read directly; use entityFile or linkTo`);
  }
  return out;
}

describe('no address by hand', () => {
  it('finds a literal X.html address, and not one in a comment', () => {
    expect(literalHrefs('// see network.html\n<a href="network.html">\nconst x = `dns.html?target=${t}`;\nhref: pageHref(\'dns\')')).toEqual([2, 3]);
  });

  it('refuses each planted violation, in a component, a library and a script', () => {
    expect(violations([
      ['components/pages/X.tsx', 'const a = <a href="network.html">x</a>;'],
      ['scripts/readme.mjs', 'const u = `${PAGES_URL}measured.html`;\nconst v = PAGES_URL + "x";'],
      ['src/lib/views.mjs', "const f = index.get(key('host', n))?.file;\nconst g = (index.get(k) || { file: null }).file;"],
      ['src/lib/routes.mjs', 'const f = index.get(k).file;'],
      ['src/lib/site.mjs', "{ file: 'index.html' }"],
    ])).toEqual([
      'components/pages/X.tsx:1 a literal X.html; use pageHref, fileHref or linkTo',
      'scripts/readme.mjs:1,2 an address on PAGES_URL by hand; use canonical, pageUrl or siteUrl',
      'src/lib/views.mjs:1,2 an entity\'s .file read directly; use entityFile or linkTo',
    ]);
  });

  it('holds no address by hand in the components, the app, the libraries, the scripts and the MCP server', () => {
    const files = sources(SITE);
    expect(files.length).toBeGreaterThan(80);
    expect(files.some(([rel]) => rel.startsWith('scripts/')) && files.some(([rel]) => rel.startsWith('src/lib/'))).toBe(true);
    expect(violations(files)).toEqual([]);
  });

  it('grants only files that exist, each with a reason', () => {
    const rels = new Set(sources(SITE).map(([rel]) => rel));
    for (const [rel, why] of Object.entries(GRACE)) {
      expect(rels.has(rel), rel).toBe(true);
      expect(why.length).toBeGreaterThan(10);
    }
  });
});
