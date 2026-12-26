#!/usr/bin/env node
// The bilingual gate (src/lib/bilingual.mjs) over the built export: every page's main content is
// Czech and English (owner doctrine 2026-12-26). A page that is still one language only is held
// against a baseline in tests/unit/baselines/ that may only shrink: a new monolingual page is
// refused, and so is a baseline entry that is now bilingual (it must leave the baseline, so the
// doctrine converges to every page). Runs after `yarn build` in `yarn verify:build`, so the
// private `just site` and the public CI both run it.
//
//   node scripts/bilingual-gate.mjs [--out DIR] [--write-baseline]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { entities } from '../src/lib/routes.mjs';
import { routeTable } from '../src/lib/site.mjs';
import { readData, rootOf } from '../src/lib/source.mjs';
import { readDocs } from '../src/lib/docs-source.mjs';
import { againstBaseline } from '../src/lib/ia.mjs';
import { pageState } from '../src/lib/bilingual.mjs';

export const SITE = resolve(fileURLToPath(new URL('..', import.meta.url)));
export const BASELINES = join(SITE, 'tests/unit/baselines');
export const FILE = 'bilingual-pages.json';
export const ABOUT =
  'The pages whose main content is still one language only, as file names, that the bilingual gate still tolerates. Only shrinks: rewrite with node scripts/bilingual-gate.mjs --write-baseline, never by hand.';

const readList = (dir) => (existsSync(join(dir, FILE)) ? JSON.parse(readFileSync(join(dir, FILE), 'utf8')).entries : []);
const writeList = (dir, entries) => writeFileSync(join(dir, FILE), `${JSON.stringify({ description: ABOUT, entries }, null, 2)}\n`);

// Every route of the site as built in `out`, each with its bilingual verdict (file, complete,
// reason). Throws when the export is missing, so the caller builds first.
export function verdicts({ root = rootOf(SITE), out = join(SITE, 'out') } = {}) {
  const { data, eco } = readData(root);
  const index = entities(data, eco, readDocs(root));
  const routes = routeTable(index);
  if (!existsSync(join(out, routes[0].file))) throw new Error(`no export in ${out}: run yarn build first`);
  return routes.map((r) => ({ file: r.file, ...pageState(readFileSync(join(out, r.file), 'utf8')) }));
}

// The monolingual pages (sorted file names) and a reason per page, from the verdicts.
export function findings(opts) {
  const v = verdicts(opts);
  const bad = v.filter((p) => !p.complete);
  return { pages: bad.map((p) => p.file).sort(), total: v.length, why: Object.fromEntries(bad.map((p) => [p.file, p.reason])) };
}

// The gate: the monolingual pages against the baseline, as the lines it prints and its exit code.
export function gate(found, baselines = BASELINES) {
  const { added, stale } = againstBaseline(found.pages, readList(baselines));
  const lines = [`bilingual gate: ${found.pages.length} of ${found.total} page(s) still one language only (baseline ${FILE})`];
  if (added.length) lines.push(`  refused: ${added.length} newly monolingual page(s), make them bilingual with the Bi helper: ${added.slice(0, 20).map((f) => `${f} (${found.why[f]})`).join(' | ')}`);
  if (stale.length) lines.push(`  refused: ${stale.length} baseline entry(ies) now bilingual, remove them from ${FILE}: ${stale.slice(0, 20).join(' | ')}`);
  return { lines, code: added.length || stale.length ? 1 : 0 };
}

export function main(argv, { log = console.log, err = console.error, baselines = BASELINES, root } = {}) {
  const i = argv.indexOf('--out');
  try {
    const found = findings({ ...(root ? { root } : {}), ...(i >= 0 ? { out: resolve(argv[i + 1]) } : {}) });
    if (argv.includes('--write-baseline')) {
      mkdirSync(baselines, { recursive: true });
      writeList(baselines, found.pages);
      log(`bilingual gate: wrote ${found.pages.length} monolingual page(s) to ${baselines}/${FILE}`);
      return 0;
    }
    const { lines, code } = gate(found, baselines);
    lines.forEach((l) => (code ? err : log)(l));
    return code;
  } catch (e) {
    err(`bilingual gate: ${e.message}`);
    return 2;
  }
}

/* c8 ignore next 3 -- CLI entry; main() is what the tests run */
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
