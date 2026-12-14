// A page's folder belongs to that page only (CONVENTIONS.md, "Where a page's code lives"):
// components/pages/<name>/ is imported by <Name>.tsx and by the files in it, never by another
// page or another page's folder. What two pages share lives in components/sections/,
// components/viz/ or src/lib/.
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

const SITE = new URL('../../', import.meta.url).pathname;
const PAGES = join(SITE, 'components/pages');

// Files that may import any page's folder, each with its reason.
const ROUTER = {
  'resolve.tsx': 'the route resolver imports every page\'s component (the docs pages live in docs/)',
};

// The page a file of components/pages/ belongs to: its folder, or its own name for <Name>.tsx.
const ownerOf = (rel) => {
  const parts = rel.split(sep);
  return parts.length > 1 ? parts[0] : parts[0].replace(/\.[^.]+$/, '').toLowerCase();
};

// Every import of `file` (relative to components/pages/) that reaches into another page's folder.
function foreign(rel, text) {
  const owner = ownerOf(rel);
  const specs = [...text.matchAll(/(?:from\s+|import\s*\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g)].map((m) => m[1]);
  return specs.filter((s) => {
    const target = relative(PAGES, resolve(dirname(join(PAGES, rel)), s));
    const parts = target.split(sep);
    return !target.startsWith('..') && parts.length > 1 && parts[0] !== owner;
  });
}

const walk = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

describe('page folders are never shared', () => {
  it('finds an import into another page\'s folder, and not one into its own or a shared folder', () => {
    expect(ownerOf('Overview.tsx')).toBe('overview');
    expect(ownerOf(join('network', 'Lab.client.tsx'))).toBe('network');
    expect(foreign('Overview.tsx', "import { Copy } from './install/Copy.client';\nimport { P } from './overview/Preview.client';")).toEqual(['./install/Copy.client']);
    expect(foreign(join('network', 'Lab.client.tsx'), "import { x } from '../dns/model';\nimport { y } from './what-if';\nimport { z } from '../../sections/what-if';")).toEqual(['../dns/model']);
    expect(foreign('Api.tsx', "const m = await import('./query/Console.client');")).toEqual(['./query/Console.client']);
  });

  it('holds for every file under components/pages/', () => {
    const files = walk(PAGES).filter((p) => /\.(tsx?|mjs)$/.test(p)).map((p) => relative(PAGES, p));
    expect(files.length).toBeGreaterThan(30);
    const found = files.filter((rel) => !ROUTER[rel])
      .flatMap((rel) => foreign(rel, readFileSync(join(PAGES, rel), 'utf8')).map((s) => `${rel} imports ${s}`));
    expect(found, 'move what two pages share to components/sections/, components/viz/ or src/lib/').toEqual([]);
  });
});
