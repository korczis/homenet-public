#!/usr/bin/env node
// Gate the site's own browser code on line coverage from the Playwright suite.
//
//   node scripts/e2e-coverage.mjs [--min 100] [--clean]
//
// tests/e2e/fixtures.mjs saves the V8 coverage of every Next.js chunk a test loaded
// (coverage/e2e/raw/), with a hash of the chunk's text in place of the text: the walk loads the
// same chunks on every page, and the export already holds them. The text is read back from the
// export here and refused when its hash differs. Each chunk is mapped back to its sources through the source map the build
// ships beside it (productionBrowserSourceMaps; the map is found through the chunk's own
// sourceMappingURL comment, and Turbopack's sectioned index maps are flattened first), by
// monocart-coverage-reports. First-party sources are those under the project, outside
// node_modules.
//   - Client components (every *.client.ts / *.client.tsx under app/, components/ and src/) are
//     UI code: they count only what the browser ran, and every one of them is gated, shipped or
//     not; a file no test loaded counts as 0%.
//   - Every other first-party source the browser loaded (src/lib/*.mjs, components/sections/
//     charts.ts, ...) also runs in Node and is gated by the unit suite: it counts what the browser
//     ran plus what the unit suite ran (coverage/unit/coverage-final.json, from `yarn test`).
// Every `c8 ignore` or `v8 ignore` in a gated client file is an exemption; each is printed with
// its written reason on every run and its lines are left out, and one without a reason fails the
// gate. Skipped (exit 0) for a production run (BASE_URL set), which collects no coverage.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decode, encode } from '@jridgewell/sourcemap-codec';
import { CoverageReport } from 'monocart-coverage-reports';

const HERE = dirname(fileURLToPath(import.meta.url));
export const SITE = resolve(HERE, '..');
export const RAW = join(SITE, 'coverage/e2e/raw');
export const UNIT = join(SITE, 'coverage/unit/coverage-final.json');
export const OUT = join(SITE, 'out');
export const ROOTS = ['app', 'components', 'src'];

function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)]));
}

export const isClient = (file) => /\.client\.tsx?$/.test(file);

// Every client component of the app, shipped or not.
export function clientFiles(site = SITE) {
  return ROOTS.flatMap((r) => walk(join(site, r))).filter(isClient).sort();
}

// A Turbopack index map ({ sections: [{ offset, map }] }) as one plain source map.
export function flatten(map) {
  if (!map.sections) return map;
  const sources = [];
  const sourcesContent = [];
  const names = [];
  const lines = [];
  for (const { offset, map: m } of map.sections) {
    const si = m.sources.map((s, i) => { sources.push(s); sourcesContent.push((m.sourcesContent || [])[i] ?? null); return sources.length - 1; });
    const ni = (m.names || []).map((n) => { names.push(n); return names.length - 1; });
    decode(m.mappings).forEach((segs, l) => {
      const line = offset.line + l;
      while (lines.length <= line) lines.push([]);
      for (const s of segs) {
        const col = s[0] + (l === 0 ? offset.column : 0);
        const seg = s.length === 1 ? [col] : [col, si[s[1]], s[2], s[3]];
        if (s.length === 5) seg.push(ni[s[4]]);
        lines[line].push(seg);
      }
    });
  }
  for (const l of lines) l.sort((a, b) => a[0] - b[0]);
  return { version: 3, file: map.file, sources, sourcesContent, names, mappings: encode(lines) };
}

// A short hash of a chunk's text, which a stored entry carries instead of the text.
export const textHash = (text) => createHash('sha256').update(text).digest('hex').slice(0, 16);

// A V8 coverage entry as the fixtures store it: its text replaced by the text's hash. The browser
// gives some entries no text (a script of a page it already left); those keep no hash.
export const slim = ({ source, ...entry }) => (source === undefined ? entry : { ...entry, sourceHash: textHash(source) });

// The chunk a coverage entry came from, in the export: its text and its source map (or null).
export function chunkOf(url, out = OUT) {
  const m = /\/(_next\/static\/chunks\/[^?#]+\.js)$/.exec(new URL(url).pathname);
  if (!m || !existsSync(join(out, m[1]))) return null;
  const chunk = join(out, m[1]);
  const source = readFileSync(chunk, 'utf8');
  const ref = /\/\/# sourceMappingURL=(\S+)\s*$/.exec(source);
  if (!ref || !existsSync(join(dirname(chunk), ref[1]))) return null;
  return { source, hash: textHash(source), sourceMap: flatten(JSON.parse(readFileSync(join(dirname(chunk), ref[1]), 'utf8'))) };
}
export const sourceMapOf = (url, out = OUT) => chunkOf(url, out)?.sourceMap ?? null;

// A stored entry with its chunk's text and source map again. Offsets mean something only in the
// text they were measured on, so another text is refused.
export function restore(entry, chunk) {
  if (entry.sourceHash !== chunk.hash) throw new Error(`e2e coverage: ${new URL(entry.url).pathname.split('/').pop()} in the export is not the chunk the browser ran; rebuild and run the suite again`);
  const { sourceHash: _hash, ...e } = entry;
  return { ...e, source: chunk.source, sourceMap: chunk.sourceMap };
}

// [project]/components/x.tsx -> <site>/components/x.tsx; anything else is not ours.
export function sourcePath(p, site = SITE) {
  const m = /\[project\]\/(.+)$/.exec(p);
  return m && !m[1].includes('node_modules') ? join(site, m[1]) : null;
}

// The lines `c8 ignore` / `v8 ignore` comments exempt in a source, with their reasons.
export function exemptions(file) {
  const lines = readFileSync(file, 'utf8').split('\n');
  const out = [];
  let open = null;
  lines.forEach((text, i) => {
    const m = /[cv]8 ignore (next(?: (\d+))?|start|stop)[^*]*?(?:--\s*(.*?))?\s*\*\//.exec(text);
    if (!m) return;
    const reason = (m[3] || '').trim();
    if (m[1] === 'start') open = { file, line: i + 1, reason, lines: [] };
    else if (m[1] === 'stop' && open) {
      open.lines = Array.from({ length: i - open.line }, (_, k) => open.line + 1 + k);
      out.push(open);
      open = null;
    } else if (m[1] !== 'stop') {
      out.push({ file, line: i + 1, reason, lines: Array.from({ length: Number(m[2] || 1) }, (_, k) => i + 2 + k) });
    }
  });
  return out;
}

// Lines the unit suite left unrun in a file ({} for a file it never saw: null).
export function unitMissing(unit, file) {
  if (!unit || !unit[file]) return null;
  const { statementMap, s } = unit[file];
  const ran = new Set();
  const not = new Set();
  for (const [k, n] of Object.entries(s)) (n > 0 ? ran : not).add(statementMap[k].start.line);
  return new Set([...not].filter((l) => !ran.has(l)));
}

// Browser line coverage of every first-party source the chunks carry: { file: { line: count } }.
export async function browserLines(raw = RAW, out = OUT, site = SITE) {
  const chunks = new Map();
  const ours = (c) => c && c.sourceMap.sources.some((p) => sourcePath(p, site));
  const chunk = (url) => {
    if (!chunks.has(url)) chunks.set(url, chunkOf(url, out));
    return chunks.get(url);
  };
  const entries = (existsSync(raw) ? readdirSync(raw) : [])
    .flatMap((name) => JSON.parse(readFileSync(join(raw, name), 'utf8')))
    // only chunks that carry a source of ours (the framework's chunks are most of the bytes)
    // and whose text the browser gave: the mapping never counted an entry without one
    .filter((e) => e.sourceHash && ours(chunk(e.url)))
    .map((e) => restore(e, chunk(e.url)));
  if (!entries.length) return {};
  const dir = join(site, 'coverage/e2e/mcr');
  rmSync(dir, { recursive: true, force: true });
  const mcr = new CoverageReport({
    name: 'e2e', outputDir: dir, reports: [['none']], logging: 'error',
    sourceFilter: (p) => Boolean(sourcePath(p, site)),
  });
  await mcr.add(entries);
  const result = await mcr.generate();
  const lines = {};
  for (const f of result.files) {
    const file = sourcePath(f.sourcePath, site);
    const own = lines[file] || (lines[file] = {});
    for (const [l, n] of Object.entries(f.data.lines)) {
      // a line V8 ran in part ("a/b") ran
      const count = typeof n === 'number' ? n : Number(String(n).split('/')[0]);
      own[l] = Math.max(own[l] || 0, count);
    }
  }
  return lines;
}

export async function lineCoverage({ raw = RAW, out = OUT, site = SITE, unit = UNIT } = {}) {
  const browser = await browserLines(raw, out, site);
  const units = existsSync(unit) ? JSON.parse(readFileSync(unit, 'utf8')) : null;
  const gated = [...new Set([...clientFiles(site), ...Object.keys(browser)])].sort();
  return gated.map((file) => {
    const client = isClient(file);
    const lines = browser[file];
    if (client) {
      if (!lines) return { file, client, pct: 0, missing: ['not loaded'], exempt: exemptions(file) };
      const exempt = exemptions(file);
      const skip = new Set(exempt.flatMap((x) => x.lines));
      const counted = Object.entries(lines).filter(([l]) => !skip.has(Number(l)));
      const missing = counted.filter(([, n]) => n === 0).map(([l]) => Number(l));
      return { file, client, pct: counted.length ? (100 * (counted.length - missing.length)) / counted.length : 100, missing, exempt };
    }
    const fromUnit = unitMissing(units, file);
    if (!fromUnit) return { file, client, pct: 0, missing: ['not in the unit coverage: run yarn test first'], exempt: [] };
    const missing = [...fromUnit].filter((l) => !(lines[l] > 0)).sort((a, b) => a - b);
    const total = Math.max(Object.keys(lines).length, missing.length);
    return { file, client, pct: missing.length ? (100 * (total - missing.length)) / total : 100, missing, exempt: [] };
  });
}

export async function main(argv, { env = process.env, log = console.log, err = console.error, ...where } = {}) {
  if (env.BASE_URL) {
    log('e2e coverage: production run, nothing collected');
    return 0;
  }
  const i = argv.indexOf('--min');
  const min = i >= 0 ? Number(argv[i + 1]) : 100;
  const site = where.site || SITE;
  const rows = await lineCoverage(where);
  let failed = 0;
  const exempt = rows.flatMap((r) => r.exempt);
  log(`exemptions: ${exempt.length || 'none'}`);
  for (const x of exempt) {
    const at = `${relative(site, x.file)}:${x.line}`;
    if (x.reason) log(`exempt ${at} -- ${x.reason}`);
    else { failed += 1; err(`EXEMPTION WITHOUT A REASON ${at}`); }
  }
  for (const r of rows) {
    const how = r.client ? '' : ' (browser and unit tests)';
    const line = `${relative(site, r.file)}: ${r.pct.toFixed(1)}%${how}${r.missing.length ? ` (missing ${r.missing.join(', ')})` : ''}`;
    if (r.pct < min) { failed += 1; err(`BELOW ${line}`); } else log(line);
  }
  log(`e2e coverage: ${rows.filter((r) => r.client).length} client components and ${rows.filter((r) => !r.client).length} shared sources, ${failed} failing (min ${min}%)`);
  if (argv.includes('--clean')) rmSync(where.raw || RAW, { recursive: true, force: true });
  return failed ? 1 : 0;
}

/* c8 ignore next 3 -- CLI entry; main() is what the tests run */
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; });
}
