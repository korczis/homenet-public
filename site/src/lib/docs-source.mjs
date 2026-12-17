// Where the site's documentation comes from, at build time (Node only): the Markdown files of the
// public repository's tree, read in either tree. In the private repository the public tree is
// what site/scripts/export-tree.mjs writes (publish/ without its README, the licence, the
// publishing contract, the public data files and site/ without build output); in the public
// repository it is the checkout itself. The generated root README is the site's Overview and is
// left out in both, so both trees render the same pages. tests/unit/docs.test.mjs proves the
// private listing equal to a real export.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { docsModel } from './docs.mjs';

// The same allowlist as scripts/export-tree.mjs (which is not exported, so it cannot be shared).
export const PUBLIC_FILES = ['homenet.json', 'ecosystem.json', 'relations.json', 'README.md'];
export const OPTIONAL_PUBLIC_FILES = ['install.sh'];
export const SKIP = new Set([
  'node_modules', 'out', '.next', '.flowbite-react', 'next-env.d.ts', 'tsconfig.tsbuildinfo', 'test-results',
  'playwright-report', 'coverage', 'export-tree.mjs', 'export-tree.test.mjs', '.git',
]);

export const isPrivateRoot = (root) => existsSync(join(root, 'publish')) && existsSync(join(root, 'inventory'));

function walk(dir, prefix = '') {
  return readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)).flatMap((d) => {
    if (SKIP.has(d.name)) return [];
    const rel = `${prefix}${d.name}`;
    return d.isDirectory() ? walk(join(dir, d.name), `${rel}/`) : [rel];
  });
}

// Every file of the public tree when its documents are pruned: its public path and where this
// tree holds it. The export writes the root README and the figures after pruning, so a link to
// them is already text in the public tree, and they are not listed here.
export function publicTree(root) {
  const tree = new Map();
  if (!isPrivateRoot(root)) {
    for (const f of walk(root)) tree.set(f, f);
    return tree;
  }
  for (const f of walk(join(root, 'publish'))) if (f !== 'README.md') tree.set(f, `publish/${f}`);
  tree.set('LICENSE.md', 'LICENSE.md');
  tree.set('docs/publishing.md', 'docs/publishing.md');
  for (const f of [...PUBLIC_FILES, ...OPTIONAL_PUBLIC_FILES]) {
    if (existsSync(join(root, 'public', f))) tree.set(`public/${f}`, `public/${f}`);
  }
  for (const f of walk(join(root, 'site'))) tree.set(`site/${f}`, `site/${f}`);
  return tree;
}

// The documents of the public tree, rendered (src/lib/docs.mjs), with the glossary of the tree's
// public data linked where they mention a term.
export function readDocs(root) {
  const tree = publicTree(root);
  const files = [...tree].filter(([p]) => p.endsWith('.md') && p !== 'README.md')
    .map(([path, source]) => ({ path, text: readFileSync(join(root, source), 'utf8') }));
  const data = tree.has('public/homenet.json') ? JSON.parse(readFileSync(join(root, tree.get('public/homenet.json')), 'utf8')) : {};
  return docsModel(files, new Set(tree.keys()), data.glossary || []);
}
