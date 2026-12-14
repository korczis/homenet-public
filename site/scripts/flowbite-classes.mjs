#!/usr/bin/env node
// Write .flowbite-react/class-list.json: the Tailwind classes of exactly the flowbite-react
// components the app imports, which app/globals.css hands to Tailwind with @source. This is the
// flowbite-react CLI's `build` step without its setup, which would rewrite app/globals.css.
//
//   node scripts/flowbite-classes.mjs      (yarn runs it before `next build` and `next dev`)
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildClassList } from 'flowbite-react/cli/utils/build-class-list';
import { extractComponentImports } from 'flowbite-react/cli/utils/extract-component-imports';

export const SITE = resolve(fileURLToPath(new URL('..', import.meta.url)));
export const SOURCES = ['app', 'components'];

export function sourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory()
    ? sourceFiles(join(dir, d.name))
    : /\.(tsx?|jsx?|mjs)$/.test(d.name) ? [join(dir, d.name)] : []));
}

// The flowbite-react components imported anywhere under the given folders, sorted.
export function importedComponents(site = SITE) {
  const names = SOURCES.flatMap((d) => sourceFiles(join(site, d)))
    .flatMap((f) => extractComponentImports(readFileSync(f, 'utf8')));
  return [...new Set(names)].sort();
}

export function writeClassList(site = SITE) {
  const components = importedComponents(site);
  const classes = buildClassList({ components, dark: true, prefix: '', version: 4 });
  mkdirSync(join(site, '.flowbite-react'), { recursive: true });
  writeFileSync(join(site, '.flowbite-react/class-list.json'), `${JSON.stringify(classes)}\n`);
  return { components, classes: classes.length };
}

/* c8 ignore next 4 -- CLI entry; writeClassList() is what the tests run */
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = writeClassList();
  console.log(`flowbite-react: ${r.classes} classes of ${r.components.join(', ')}`);
}
