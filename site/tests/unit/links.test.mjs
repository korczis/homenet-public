// The one link layer (src/lib/links.mjs): a story page by its id, any other route file checked
// against the route table (exactly while the build renders, by shape in the browser), and no
// component that writes an internal address by hand.
import { afterEach, describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileHref, pageHref, linkTo, file } from '../../src/lib/links.mjs';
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

  it('re-exports the entity link and file of routes.mjs', () => {
    expect(linkTo).toBe(routes.linkTo);
    expect(file).toBe(routes.file);
  });
});

// Files that may still write a literal address, each with its reason; none is left.
const GRACE = {};

const LITERAL = /(["'`])\/?[a-z0-9_-]+\.html\b/;
const walk = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});
// The lines of code (comments left out) that hold a literal X.html address.
function literalHrefs(text) {
  return text.split('\n').map((line, i) => [i + 1, line]).filter(([, line]) => {
    const code = line.trim();
    return !code.startsWith('//') && !code.startsWith('*') && LITERAL.test(code);
  }).map(([n]) => n);
}

describe('no address by hand', () => {
  it('finds a literal X.html address, and not one in a comment', () => {
    expect(literalHrefs('// see network.html\n<a href="network.html">\nconst x = `dns.html?target=${t}`;\nhref: pageHref(\'dns\')')).toEqual([2, 3]);
  });

  it('holds no literal X.html address in a component outside the link layer', () => {
    const files = ['components', 'app'].flatMap((d) => walk(join(SITE, d))).filter((p) => /\.(tsx?|mjs)$/.test(p));
    expect(files.length).toBeGreaterThan(20);
    const found = files.map((p) => [relative(SITE, p), literalHrefs(readFileSync(p, 'utf8'))])
      .filter(([rel, lines]) => lines.length && !GRACE[rel]).map(([rel, lines]) => `${rel}:${lines.join(',')}`);
    expect(found, 'use pageHref, fileHref or linkTo from src/lib/links.mjs').toEqual([]);
  });
});
