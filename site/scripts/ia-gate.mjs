#!/usr/bin/env node
// The information-architecture gate (src/lib/ia.mjs) over the data and the built export: no
// new stub page (fewer than MIN_DETAIL data-derived sections) and no new badge, label or heading
// that names an entity or a collection without linking to it. Both lists are held against a
// baseline in tests/unit/baselines/ that may only shrink: a new finding is refused, and so is a
// baseline entry that is no longer found (it must leave the baseline). Runs after `yarn build`
// in `yarn verify:build`, so the private `just site` and the public CI both run it.
//
//   node scripts/ia-gate.mjs [--out DIR] [--write-baseline]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { entities } from '../src/lib/routes.mjs';
import { routeTable } from '../src/lib/site.mjs';
import { readData, rootOf } from '../src/lib/source.mjs';
import { readDocs } from '../src/lib/docs-source.mjs';
import { againstBaseline, countBy, linkableNames, mentionKind, stubPages, unlinkedMentions } from '../src/lib/ia.mjs';

export const SITE = resolve(fileURLToPath(new URL('..', import.meta.url)));
export const BASELINES = join(SITE, 'tests/unit/baselines');
export const STUBS = 'stub-pages.json';
export const MENTIONS = 'unlinked-mentions.json';

// What each baseline holds, written into it (the folder's README lists it from there).
export const ABOUT = {
  [STUBS]: 'The pages the stub gate still tolerates (fewer than three data-derived sections), as kind:id. Only shrinks: rewrite with node scripts/ia-gate.mjs --write-baseline, never by hand.',
  [MENTIONS]: 'The badges, labels and headings that name an entity or a collection without a link, as the page and the text separated by a tab, that the gate still tolerates. Only shrinks: rewrite with node scripts/ia-gate.mjs --write-baseline, never by hand.',
};
const readList = (dir, f) => (existsSync(join(dir, f)) ? JSON.parse(readFileSync(join(dir, f), 'utf8')).entries : []);
const writeList = (dir, f, entries) => writeFileSync(join(dir, f), `${JSON.stringify({ description: ABOUT[f], entries }, null, 2)}\n`);

// Both findings of the site as built in `out`: stub pages and unlinked mentions, with counts.
export function findings({ root = rootOf(SITE), out = join(SITE, 'out') } = {}) {
  const { data, eco } = readData(root);
  const index = entities(data, eco, readDocs(root));
  const routes = routeTable(index);
  if (!existsSync(join(out, routes[0].file))) throw new Error(`no export in ${out}: run yarn build first`);
  const names = linkableNames(index);
  const stubs = stubPages(data, index, eco);
  const mentions = routes.flatMap((r) => unlinkedMentions(readFileSync(join(out, r.file), 'utf8'), r.file, names)).sort();
  return { stubs, mentions, counts: { stubs: countBy(stubs), mentions: countBy(mentions, mentionKind(names)) } };
}

// The gate: each list against its baseline, as the lines it prints and its exit code.
export function gate(found, baselines = BASELINES) {
  const lines = [];
  let failed = false;
  for (const [label, file, list, counts] of [
    ['stub pages', STUBS, found.stubs, found.counts.stubs],
    ['unlinked mentions', MENTIONS, found.mentions, found.counts.mentions],
  ]) {
    const { added, stale } = againstBaseline(list, readList(baselines, file));
    lines.push(`ia gate: ${list.length} ${label} (baseline ${file}) ${JSON.stringify(counts)}`);
    if (added.length) lines.push(`  refused: ${added.length} new ${label}, add the detail or the link: ${added.slice(0, 20).join(' | ')}`);
    if (stale.length) lines.push(`  refused: ${stale.length} baseline entries no longer found, remove them from ${file}: ${stale.slice(0, 20).join(' | ')}`);
    failed ||= added.length > 0 || stale.length > 0;
  }
  return { lines, code: failed ? 1 : 0 };
}

export function main(argv, { log = console.log, err = console.error, baselines = BASELINES, root } = {}) {
  const i = argv.indexOf('--out');
  try {
    const found = findings({ ...(root ? { root } : {}), ...(i >= 0 ? { out: resolve(argv[i + 1]) } : {}) });
    if (argv.includes('--write-baseline')) {
      mkdirSync(baselines, { recursive: true });
      writeList(baselines, STUBS, found.stubs);
      writeList(baselines, MENTIONS, found.mentions);
      log(`ia gate: wrote ${found.stubs.length} stub pages and ${found.mentions.length} unlinked mentions to ${baselines}`);
      return 0;
    }
    const { lines, code } = gate(found, baselines);
    lines.forEach((l) => (code ? err : log)(l));
    return code;
  } catch (e) {
    err(`ia gate: ${e.message}`);
    return 2;
  }
}

/* c8 ignore next 3 -- CLI entry; main() is what the tests run */
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
