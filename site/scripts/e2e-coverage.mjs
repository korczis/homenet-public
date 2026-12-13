#!/usr/bin/env node
// Gate every first-party module the site serves on line coverage from the Playwright suite.
//
//   node scripts/e2e-coverage.mjs [--min 100] [--clean]
//
// The gated set is read from the build, not typed: every .mjs under dist/js/ maps back to its
// source (dist/js/client/x.mjs -> src/client/x.mjs, dist/js/lib/x.mjs -> src/lib/x.mjs), and every
// file under src/client/ is gated even if the build forgot to ship it.
//   - Browser modules (src/client/) count only what the browser ran: they are UI code.
//   - Shared modules (src/lib/, run by the browser and by Node) count what the browser ran plus
//     what the unit suite ran (coverage/unit/coverage-final.json, from `yarn test`): a line no
//     test of either kind ran is refused.
// Every `c8 ignore` in a gated file is an exemption; each is printed with its written reason on
// every run, and one without a reason fails the gate. A file the browser never loaded counts as
// 0%. Skipped (exit 0) for a production run (BASE_URL set), which collects no coverage.
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import v8ToIstanbul from 'v8-to-istanbul';
import libCoverage from 'istanbul-lib-coverage';

const HERE = dirname(fileURLToPath(import.meta.url));
export const SITE = resolve(HERE, '..');
export const RAW = join(SITE, 'coverage/e2e/raw');
export const UNIT = join(SITE, 'coverage/unit/coverage-final.json');
export const DIST = join(SITE, 'dist');

function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory()
    ? walk(join(dir, d.name))
    : d.name.endsWith('.mjs') ? [join(dir, d.name)] : []));
}

export function sourceFiles(dir = join(SITE, 'src/client')) {
  return walk(dir);
}

// /js/client/pages/dns.mjs -> <site>/src/client/pages/dns.mjs; /js/lib/model.mjs -> src/lib/...
export function toSource(url) {
  const m = /\/js\/((?:client|lib)\/.+\.mjs)$/.exec(new URL(url, 'http://x').pathname);
  return m ? join(SITE, 'src', m[1]) : null;
}

// Everything the build serves from dist/js, mapped to sources, plus every browser module.
export function gatedFiles(dist = DIST) {
  const served = walk(join(dist, 'js')).map((f) => toSource(`/${relative(dist, f)}`));
  return [...new Set([...sourceFiles(), ...served])].sort();
}

export const isShared = (file) => file.startsWith(join(SITE, 'src/lib'));

export function exemptions(files) {
  return files.flatMap((file) => readFileSync(file, 'utf8').split('\n').flatMap((line, i) => {
    const m = /c8 ignore[^*]*?(?:--\s*(.*?))?\s*\*\//.exec(line);
    return m ? [{ file, line: i + 1, reason: (m[1] || '').trim() }] : [];
  }));
}

function unitLines(unit) {
  if (!existsSync(unit)) return null;
  const map = libCoverage.createCoverageMap(JSON.parse(readFileSync(unit, 'utf8')));
  return (file) => (map.files().includes(file) ? map.fileCoverageFor(file).getLineCoverage() : {});
}

export async function lineCoverage(raw = RAW, files = gatedFiles(), unit = UNIT) {
  const map = libCoverage.createCoverageMap({});
  for (const name of existsSync(raw) ? readdirSync(raw) : []) {
    for (const entry of JSON.parse(readFileSync(join(raw, name), 'utf8'))) {
      const path = toSource(entry.url);
      if (!path || !existsSync(path)) continue;
      const conv = v8ToIstanbul(path, 0, { source: entry.source });
      await conv.load();
      conv.applyCoverage(entry.functions);
      map.merge(conv.toIstanbul());
    }
  }
  const fromUnit = unitLines(unit);
  return files.map((file) => {
    const shared = isShared(file);
    if (shared && !fromUnit) return { file, pct: 0, missing: ['no unit coverage: run yarn test first'], shared };
    if (!map.files().includes(file) && !shared) return { file, pct: 0, missing: ['not loaded'], shared };
    const browser = map.files().includes(file) ? map.fileCoverageFor(file).getLineCoverage() : {};
    const lines = { ...browser };
    if (shared) for (const [l, n] of Object.entries(fromUnit(file))) lines[l] = (lines[l] || 0) + n;
    const missing = Object.entries(lines).filter(([, n]) => n === 0).map(([l]) => Number(l));
    const total = Object.keys(lines).length;
    const ran = Object.values(browser).filter((n) => n > 0).length;
    return { file, pct: total ? (100 * (total - missing.length)) / total : 100, missing, shared, browser: ran };
  });
}

export async function main(argv, {
  env = process.env, log = console.log, err = console.error, raw = RAW, files, unit = UNIT,
} = {}) {
  if (env.BASE_URL) {
    log('e2e coverage: production run, nothing collected');
    return 0;
  }
  const i = argv.indexOf('--min');
  const min = i >= 0 ? Number(argv[i + 1]) : 100;
  const gated = files || gatedFiles();
  let failed = 0;
  const exempt = exemptions(gated);
  log(`exemptions: ${exempt.length || 'none'}`);
  for (const x of exempt) {
    const where = `${relative(SITE, x.file)}:${x.line}`;
    if (x.reason) log(`exempt ${where} -- ${x.reason}`);
    else { failed += 1; err(`EXEMPTION WITHOUT A REASON ${where}`); }
  }
  const rows = await lineCoverage(raw, gated, unit);
  for (const r of rows) {
    const how = r.shared ? ` (browser ran ${r.browser ?? 0} lines; with unit tests)` : '';
    const line = `${relative(SITE, r.file)}: ${r.pct.toFixed(1)}%${how}${r.missing.length ? ` (missing ${r.missing.join(', ')})` : ''}`;
    if (r.pct < min) { failed += 1; err(`BELOW ${line}`); } else log(line);
  }
  log(`e2e coverage: ${rows.length} served files, ${failed} failing (min ${min}%)`);
  if (argv.includes('--clean')) rmSync(raw, { recursive: true, force: true });
  return failed ? 1 : 0;
}

/* c8 ignore next 3 -- CLI entry; main() is what the tests run */
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; });
}
