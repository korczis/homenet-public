#!/usr/bin/env node
// The feature existence matrix and its gate (fleet rule fleet.capability-exists-on-every-surface,
// project rule project.capability-exists-on-every-surface). A capability exists only when it is
// tested, documented, enforced, visible on the landing, deployed and checked, explained where it
// is used, wired into an interactive view and served by the API and an MCP tool.
//
// The features are the files of ../.ai/repo/features/*.md (schema feature/v1). A record names
// what the feature is made of, never whether a column holds: its front matter gives its rules
// (`rules:`), its `## Made of` section the page, the documents, the words that name it, its
// tests, its interactive views, its tools and its API files, and its `## Existence` section a
// reason for every column that does not apply. The documents are in the body, not in `docs:`:
// the Majordomus document index refuses this repository's documents (their `audience` key), so
// a `docs:` reference would not resolve in `majordomus product validate`. Each cell is then derived:
//
//   tested       every named test file exists and names the feature (its page, a view or a tool)
//   documented   every named document exists and names the feature (one of its words)
//   enforced     every rule of `rules:` exists under .ai/repo/rules/
//   landing      the built landing page (out/index.html) links the feature's page
//   deployed     the built page is in the sitemap, and the Pages workflow runs the production
//                check (VERIFY_JOB) whose walk follows the links of the served site
//   explained    the built page's <main> names the feature (one of its words)
//   interactive  every named view is a client component the feature's page imports
//   api          every named tool is in TOOLS (the MCP and WebMCP registry), and every named API
//                file is written by FILES (the static JSON API with OpenAPI)
//
// Without a build (out/) the landing, deployed and explained cells are not judged, and the run
// says so. The judged matrix is written to features.json, which the site renders as
// features.html (the public repository has no .ai/, so the page reads the file).
//
//   node scripts/features.mjs              judge and write features.json
//   node scripts/features.mjs --check      the gate: refuse a new gap, a stale or grown baseline,
//                                          a malformed record and a stale features.json
//   node scripts/features.mjs --shrink     write the smaller baseline once gaps are paid
//   node scripts/features.mjs --self-test  prove the gate refuses a planted gap on a fixture
//
// exit 0 holds, 1 refused.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { blob, VERIFY_JOB } from '../src/lib/deploy.mjs';
import { PAGES } from '../src/lib/site.mjs';
import { pageHref } from '../src/lib/links.mjs';
import { KINDS } from '../src/lib/routes.mjs';
import { TOOLS } from '../src/lib/registry.mjs';
import { FILES } from '../src/lib/api.mjs';

export const SITE = resolve(fileURLToPath(new URL('..', import.meta.url)));
export const FEATURES = '.ai/repo/features';
export const MATRIX = 'site/features.json';
export const BASELINE = 'site/features-baseline.json';
export const WORKFLOW = 'publish/.github/workflows/pages.yml';

// The columns, in the fleet rule's order. `built` columns read the export.
export const COLUMNS = [
  { key: 'tested', title: 'Tested' },
  { key: 'documented', title: 'Documented' },
  { key: 'enforced', title: 'Enforced' },
  { key: 'landing', title: 'On the landing', built: true },
  { key: 'deployed', title: 'Deployed and checked', built: true },
  { key: 'explained', title: 'Explained in the UI', built: true },
  { key: 'interactive', title: 'Interactive view' },
  { key: 'api', title: 'API and MCP' },
];
const KEYS = COLUMNS.map((c) => c.key);
const BUILT = COLUMNS.filter((c) => c.built).map((c) => c.key);

// ---- Reading a record.

const list = (v) => v.split(',').map((x) => x.trim()).filter(Boolean);

// The front matter of a feature/v1 record: scalars and [a, b] lists.
export function frontMatter(text) {
  const m = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (!m) return null;
  return Object.fromEntries(m[1].split('\n').filter((l) => /^[a-z_]+:/.test(l)).map((l) => {
    const i = l.indexOf(':');
    const v = l.slice(i + 1).trim();
    return [l.slice(0, i), v.startsWith('[') ? list(v.slice(1, -1)) : v];
  }));
}

// The `- Key: value` lines of one `## Heading` section of the body.
export function section(text, heading) {
  const m = new RegExp(`^## ${heading}\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm').exec(text);
  if (!m) return {};
  return Object.fromEntries([...m[1].matchAll(/^- ([A-Za-z ]+): (.+)$/gm)].map(([, k, v]) => [k.trim().toLowerCase(), v.trim()]));
}

// One record: what it is and what it is made of, and the problems of its shape.
export function readRecord(path, text) {
  const fm = frontMatter(text) || {};
  const made = section(text, 'Made of');
  const na = section(text, 'Existence');
  const errors = [];
  if (fm.schema !== 'feature/v1') errors.push('front matter: schema is not feature/v1');
  if (!fm.id || `${fm.id}.md` !== path.split('/').pop()) errors.push('front matter: the id is not the file name');
  if (!made.page) errors.push('## Made of: no `- Page:`');
  if (!made.words) errors.push('## Made of: no `- Words:`');
  const reasons = {};
  for (const [k, v] of Object.entries(na)) {
    const key = k === 'api and mcp' ? 'api' : k;
    const why = /^not applicable, (.{10,})$/.exec(v);
    if (!KEYS.includes(key)) errors.push(`## Existence: ${k} is no column (${KEYS.join(', ')})`);
    else if (!why) errors.push(`## Existence: ${k} needs "not applicable, <the reason>"`);
    else reasons[key] = why[1];
  }
  return {
    id: fm.id, path, title: fm.title || fm.id, short: fm.short_title || fm.title || fm.id, summary: fm.summary || '',
    rules: fm.rules || [], docs: list(made.docs || ''),
    page: made.page || '', words: list(made.words || ''), tests: list(made.tests || ''), views: list(made.views || ''),
    tools: list(made.tools || ''), api: list(made.api || ''), reasons, errors,
  };
}

export function readRecords(root) {
  const dir = join(root, FEATURES);
  if (!existsSync(dir)) return null;
  return readdirSync(dir).filter((f) => f.endsWith('.md') && f !== 'README.md').sort()
    .map((f) => readRecord(`${FEATURES}/${f}`, readFileSync(join(dir, f), 'utf8')));
}

// ---- Judging a record.

// The route file of a page: a story page by its id, or a route file itself.
export const pageFile = (page) => (PAGES.some((p) => p.id === page) ? pageHref(page) : page);
// The landing page's file, and the export it is built into.
export const LANDING = pageHref('overview');
const OUT = 'site/out';

const has = (root, rel) => existsSync(join(root, rel));
const read = (root, rel) => readFileSync(join(root, rel), 'utf8');
const mentions = (text, words) => words.some((w) => text.toLowerCase().includes(w.toLowerCase()));
const base = (p) => p.split('/').pop().replace(/\.(client\.)?[a-z]+$/, '');

// Every rule id of the effective set: the `id:` of every rule file under .ai/repo/rules/.
export function ruleIds(root) {
  const out = new Set();
  const walk = (dir) => {
    for (const d of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, d.name);
      if (d.isDirectory()) walk(p);
      else if (d.name.endsWith('.md')) {
        const id = /^id: (\S+)$/m.exec(readFileSync(p, 'utf8'));
        if (id) out.add(id[1]);
      }
    }
  };
  if (has(root, '.ai/repo/rules')) walk(join(root, '.ai/repo/rules'));
  return out;
}

// The served paths FILES writes, a template segment as a pattern.
const apiPattern = (p) => new RegExp(`^${p.slice(1).replace(/[.]/g, '\\.').replace(/\{\w+\}/g, '[a-z0-9_-]+')}$`);
export const servedApi = (path) => FILES.some((f) => apiPattern(f.path).test(path));

// The text of the <main> of a built page, without its tags.
export const mainText = (html) => ((/<main>([\s\S]*?)<\/main>/.exec(html) || [])[1] || '').replace(/<[^>]+>/g, ' ');

// The components a page is made of: its component and its own folder (components/pages/).
function pageSources(root, file) {
  const page = PAGES.find((p) => p.file === file);
  const kind = KINDS.find((k) => k.index === file);
  const dir = join(root, 'site/components/pages');
  if (!page) return kind ? [read(root, 'site/components/pages/Catalogue.tsx'), read(root, 'site/components/sections/Sections.tsx')] : [];
  const name = page.id.charAt(0).toUpperCase() + page.id.slice(1);
  const own = existsSync(join(dir, `${name}.tsx`)) ? [readFileSync(join(dir, `${name}.tsx`), 'utf8')] : [];
  const folder = existsSync(join(dir, page.id)) ? readdirSync(join(dir, page.id)).map((f) => readFileSync(join(dir, page.id, f), 'utf8')) : [];
  const sources = [...own, ...folder, read(root, 'site/app/layout.tsx')];
  // and the shared sections a page renders through (components/sections/), one level deep.
  const shared = [...new Set(sources.flatMap((t) => [...t.matchAll(/from '[./]*\/sections\/([A-Za-z]+)'/g)].map((x) => x[1])))];
  return [...sources, ...shared.map((n) => join(root, 'site/components/sections', `${n}.tsx`)).filter(existsSync).map((p) => readFileSync(p, 'utf8'))];
}

// An evidence item: its text, and where a reader can see it: a page of the site (page), a file of
// the static API (api) or a public file of the repository (href).
const onSite = (file) => ({ text: file, page: file });
const inRepo = (path) => (path.startsWith('site/') ? { text: path, href: blob(path) } : { text: path });

// The cells of one record: each { state: ok | gap | na | unjudged, evidence, looked }.
export function judge(root, r, { built = has(root, `${OUT}/${LANDING}`), rules = ruleIds(root) } = {}) {
  const file = pageFile(r.page);
  const named = [file, ...r.views.map(base), ...r.tools];
  const out = {};
  const cell = (key, ok, evidence, looked) => {
    if (r.reasons[key]) {
      out[key] = ok && evidence.length ? { state: 'gap', evidence, looked: 'declared not applicable, but it has evidence: drop the declaration' }
        : { state: 'na', evidence: [], reason: r.reasons[key] };
    } else out[key] = { state: ok ? 'ok' : 'gap', evidence: ok ? evidence : [], looked };
  };
  const tests = r.tests.filter((t) => has(root, t) && mentions(read(root, t), named));
  cell('tested', r.tests.length > 0 && tests.length === r.tests.length, tests.map(inRepo),
    'a named test file that exists and names the page, a view or a tool');
  const docs = r.docs.filter((d) => has(root, d) && mentions(read(root, d), r.words));
  cell('documented', r.docs.length > 0 && docs.length === r.docs.length, docs.map(inRepo),
    'every named document exists and names the feature');
  const known = r.rules.filter((x) => rules.has(x));
  cell('enforced', r.rules.length > 0 && known.length === r.rules.length, known.map((x) => ({ text: x })),
    'every rule of `rules:` exists under .ai/repo/rules/');
  const sources = pageSources(root, file);
  const views = r.views.filter((v) => /\.client\.tsx?$/.test(v) && has(root, v) && sources.some((s) => s.includes(base(v))));
  cell('interactive', r.views.length > 0 && views.length === r.views.length, views.map(inRepo),
    'every named view is a client component the page imports');
  const tools = r.tools.filter((t) => TOOLS.some((x) => x.name === t));
  const api = r.api.filter(servedApi);
  cell('api', r.tools.length > 0 && r.api.length > 0 && tools.length === r.tools.length && api.length === r.api.length,
    [...tools.map((t) => ({ text: `tool ${t}` })), ...api.map((a) => ({ text: a, api: a }))],
    'every named tool in TOOLS and every named API file written by FILES');
  if (!built) {
    for (const key of BUILT) out[key] = r.reasons[key] ? { state: 'na', evidence: [], reason: r.reasons[key] } : { state: 'unjudged', evidence: [], looked: 'no build (out/): not judged' };
    return Object.fromEntries(KEYS.map((k) => [k, out[k]]));
  }
  const landing = read(root, `${OUT}/${LANDING}`);
  const linked = file === LANDING || new RegExp(`href="${file.replace(/\./g, '\\.')}(\\?[^"]*)?"`).test(landing);
  cell('landing', linked, [onSite(LANDING)], `the landing page links ${file}`);
  const sitemap = has(root, `${OUT}/sitemap.xml`) ? read(root, `${OUT}/sitemap.xml`) : '';
  const listed = sitemap.includes(`/${file === LANDING ? '' : file}</loc>`);
  const checked = has(root, WORKFLOW) && read(root, WORKFLOW).includes(`name: ${VERIFY_JOB}`);
  cell('deployed', listed && checked, [onSite(file), { text: `${WORKFLOW}: ${VERIFY_JOB}`, href: blob('.github/workflows/pages.yml') }],
    `the sitemap lists ${file} and the Pages workflow runs "${VERIFY_JOB}"`);
  const html = has(root, `${OUT}/${file}`) ? read(root, `${OUT}/${file}`) : '';
  cell('explained', mentions(mainText(html), r.words), [onSite(file)], `the <main> of ${file} names the feature`);
  return Object.fromEntries(KEYS.map((k) => [k, out[k]]));
}

// The matrix: every record with its cells, whether the build was read, and each record's errors.
export function matrix(root, opts = {}) {
  const records = readRecords(root);
  if (!records) return null;
  const built = opts.built ?? has(root, `${OUT}/${LANDING}`);
  const rules = ruleIds(root);
  return {
    built,
    rows: records.map((r) => ({ ...r, page: pageFile(r.page), cells: judge(root, r, { built, rules }) })),
  };
}

// The gaps of a matrix, { id: [column, ...] }.
export function gapsOf(m) {
  const out = {};
  for (const r of m.rows) {
    const cols = KEYS.filter((k) => r.cells[k].state === 'gap');
    if (cols.length) out[r.id] = cols;
  }
  return out;
}

const pairs = (gaps) => Object.entries(gaps).flatMap(([id, cols]) => cols.map((c) => `${id}:${c}`));

// The findings of the gate: malformed records, new gaps, stale or grown baseline entries.
export function findings(m, baseline, before = null) {
  const out = [];
  const now = new Set(pairs(gapsOf(m)));
  const listed = new Set(pairs(baseline));
  const ids = new Set(m.rows.map((r) => r.id));
  for (const r of m.rows) {
    for (const e of r.errors) out.push(`${r.path}: ${e}`);
    for (const k of KEYS) {
      if (r.cells[k].state === 'gap' && !listed.has(`${r.id}:${k}`)) out.push(`${r.path}: ${k} is a new gap (${r.cells[k].looked}); give it its evidence, or a reason under ## Existence`);
    }
  }
  for (const p of listed) {
    const [id, col] = p.split(':');
    if (!ids.has(id) || !KEYS.includes(col)) out.push(`${BASELINE}: ${p} names no feature or no column`);
    else if ((m.built || !BUILT.includes(col)) && !now.has(p)) out.push(`${BASELINE}: ${p} is no longer a gap; write the smaller baseline: node scripts/features.mjs --shrink`);
  }
  if (before) {
    const was = new Set(pairs(before));
    for (const p of listed) if (!was.has(p)) out.push(`${BASELINE}: ${p} was added; the baseline only shrinks`);
  }
  return out;
}

// The baseline without the gaps paid since: never one more entry.
export function shrunk(m, baseline) {
  const now = gapsOf(m);
  const out = {};
  for (const [id, cols] of Object.entries(baseline)) {
    const keep = cols.filter((c) => (!m.built && BUILT.includes(c)) || (now[id] || []).includes(c));
    if (keep.length) out[id] = keep;
  }
  return out;
}

export const readBaseline = (root) => (has(root, BASELINE) ? JSON.parse(read(root, BASELINE)).gaps : {});

const BASELINE_TEXT = 'The gaps of the feature existence matrix (scripts/features.mjs) its gate tolerates, as '
  + 'feature: [columns]. The list only shrinks: write it with --shrink, never by hand.';
export function writeBaseline(root, gaps) {
  const sorted = Object.fromEntries(Object.entries(gaps).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(join(root, BASELINE), `${JSON.stringify({ description: BASELINE_TEXT, gaps: sorted }, null, 2)}\n`);
}

// The baseline at the base commit (FEATURES_BASE, else the merge base with origin/main), or null.
export function baseBaseline(root, env = process.env, run = execFileSync) {
  const git = (args) => run('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  try {
    const at = env.FEATURES_BASE || git(['merge-base', 'HEAD', 'origin/main']);
    return JSON.parse(git(['show', `${at}:${BASELINE}`])).gaps;
  } catch {
    return null;
  }
}

// What features.json holds: the columns and every feature with its cells, as the page renders it.
export function document(m) {
  return {
    description: 'The feature existence matrix of homenet, judged by site/scripts/features.mjs from the '
      + 'feature registry (.ai/repo/features/), the tests, the documents, the rules, the build and the '
      + 'registries of the API and MCP tools. Do not edit: run yarn features.',
    columns: COLUMNS,
    features: m.rows.map((r) => ({ id: r.id, title: r.title, short: r.short, summary: r.summary, page: r.page, cells: r.cells })),
  };
}

export const readMatrix = (root) => (has(root, MATRIX) ? JSON.parse(read(root, MATRIX)) : null);
export const serialise = (doc) => `${JSON.stringify(doc, null, 2)}\n`;

// The gate on a tree: [] when it holds.
export function check(root, env = process.env, run = execFileSync) {
  const m = matrix(root);
  if (!m) {
    const doc = readMatrix(root);
    return doc && Array.isArray(doc.features) && doc.features.length ? []
      : [`${MATRIX}: missing or empty, and this tree has no ${FEATURES} to judge`];
  }
  const out = findings(m, readBaseline(root), baseBaseline(root, env, run));
  if (m.built) {
    const doc = readMatrix(root);
    if (!doc || serialise(doc) !== serialise(document(m))) out.push(`${MATRIX}: stale; run yarn features, then build again`);
  }
  return out;
}

// ---- Self-test: a fixture tree, broken one way at a time.

const RECORD = (id, extra = '') => `---\nschema: feature/v1\nid: ${id}\nkind: feature\ntitle: The ${id}\n`
  + `headline: The ${id}.\nsummary: The ${id} summary.\nstatus: stable\nrules: [project.x]\n---\n\n`
  + `## Made of\n\n- Page: network\n- Docs: site/README.md\n- Words: ${id} words\n- Tests: site/tests/${id}.spec.mjs\n`
  + `- Views: site/components/pages/network/View.client.tsx\n- Tools: what_if\n- API: api/links.json\n${extra}`;
// beta serves nothing to programs, and says why.
const BETA = (existence = '- api: not applicable, a fixture with nothing to serve\n') => RECORD('beta', `\n## Existence\n\n${existence}`)
  .replace('- Tools: what_if\n- API: api/links.json\n', '');

// The fixture's feature page: a story page of the site.
const NET = pageHref('network');

export function fixture(change = {}) {
  const root = mkdtempSync(join(tmpdir(), 'features-'));
  const files = {
    [`${FEATURES}/alpha.md`]: RECORD('alpha'),
    [`${FEATURES}/beta.md`]: BETA(),
    '.ai/repo/rules/project/x.v1.md': '---\nid: project.x\n---\n',
    'site/README.md': 'The alpha words and the beta words.\n',
    'site/tests/alpha.spec.mjs': `open('${NET}')\n`,
    'site/tests/beta.spec.mjs': `open('${NET}')\n`,
    'site/components/pages/Network.tsx': "import { View } from './network/View.client';\n",
    'site/components/pages/network/View.client.tsx': "'use client';\n",
    'site/app/layout.tsx': '',
    [`${OUT}/${LANDING}`]: `<a href="${NET}">x</a>`,
    [`${OUT}/sitemap.xml`]: `<loc>https://x/${NET}</loc>`,
    [`${OUT}/${NET}`]: '<main>alpha words, beta words</main>',
    [WORKFLOW]: `jobs:\n  production:\n    name: ${VERIFY_JOB}\n`,
    ...change,
  };
  for (const [rel, text] of Object.entries(files)) {
    if (text === null) continue;
    mkdirSync(dirname(join(root, rel)), { recursive: true });
    writeFileSync(join(root, rel), text);
  }
  return root;
}

// Each case: a change to the fixture, the baseline it starts with, and what the gate must say.
export const CASES = [
  { name: 'a whole tree holds', change: {}, expect: [] },
  { name: 'a planted gap is refused', change: { 'site/README.md': 'Nothing here.\n' }, expect: [/alpha\.md: documented is a new gap/, /beta\.md: documented is a new gap/] },
  { name: 'a listed gap is tolerated', change: { 'site/README.md': 'The beta words.\n' }, baseline: { alpha: ['documented'] }, expect: [] },
  { name: 'a paid gap must leave the baseline', change: {}, baseline: { alpha: ['documented'] }, expect: [/alpha:documented is no longer a gap/] },
  { name: 'a grown baseline is refused', change: { 'site/README.md': 'The beta words.\n' }, baseline: { alpha: ['documented'] }, before: {}, expect: [/alpha:documented was added/] },
  { name: 'a not-applicable cell with evidence is refused', change: { [`${FEATURES}/beta.md`]: BETA('- api: not applicable, a fixture with nothing to serve\n- tested: not applicable, the fixture says so\n') }, expect: [/beta\.md: tested is a new gap \(declared not applicable, but it has evidence/] },
  { name: 'a reason is required', change: { [`${FEATURES}/beta.md`]: BETA('- api: n/a\n') }, expect: [/beta\.md: ## Existence: api needs/, /beta\.md: api is a new gap/] },
  { name: 'no landing link is a gap', change: { [`${OUT}/${LANDING}`]: '<p>nothing</p>' }, expect: [/alpha\.md: landing is a new gap/, /beta\.md: landing is a new gap/] },
  { name: 'no production check is a gap', change: { [WORKFLOW]: 'jobs: {}\n' }, expect: [/alpha\.md: deployed is a new gap/, /beta\.md: deployed is a new gap/] },
];

export function selfTest(log = () => {}) {
  const failed = [];
  for (const c of CASES) {
    const root = fixture(c.change);
    try {
      const m = matrix(root);
      const got = findings(m, c.baseline || {}, c.before || null);
      const ok = got.length === c.expect.length && c.expect.every((re, i) => re.test(got[i]));
      log(`${ok ? 'ok  ' : 'FAIL'} ${c.name}${ok ? '' : `: ${JSON.stringify(got)}`}`);
      if (!ok) failed.push(c.name);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }
  return failed;
}

// ---- The command line.

export function main(argv, { root = resolve(SITE, '..'), env = process.env, log = console.log, err = console.error, run = execFileSync } = {}) {
  if (argv.includes('--self-test')) {
    const failed = selfTest(log);
    if (failed.length) err(`features: the gate failed its own test: ${failed.join('; ')}`);
    return failed.length ? 1 : 0;
  }
  const m = matrix(root);
  if (argv.includes('--check')) {
    const out = check(root, env, run);
    if (!m) log(`features: no ${FEATURES} in this tree (the public export); ${MATRIX} was judged in the private repository`);
    else {
      for (const r of m.rows) for (const k of KEYS) if (r.cells[k].state === 'na') log(`not applicable: ${r.id} ${k}: ${r.cells[k].reason}`);
      if (!m.built) log(`features: no build (site/out/): ${BUILT.join(', ')} not judged`);
    }
    for (const f of out) err(`features: ${f}`);
    if (!out.length) log(`features: the matrix holds (${m ? `${m.rows.length} features, ${pairs(readBaseline(root)).length} known gaps` : 'judged elsewhere'})`);
    return out.length ? 1 : 0;
  }
  if (!m) {
    err(`features: no ${FEATURES} here; run it in the private repository`);
    return 1;
  }
  if (argv.includes('--shrink')) {
    writeBaseline(root, shrunk(m, readBaseline(root)));
    log(`features: wrote ${BASELINE}`);
    return 0;
  }
  if (argv.includes('--init')) {
    if (has(root, BASELINE)) {
      err(`features: ${BASELINE} exists; it only shrinks (--shrink)`);
      return 1;
    }
    writeBaseline(root, gapsOf(m));
    log(`features: wrote ${BASELINE}`);
    return 0;
  }
  writeFileSync(join(root, MATRIX), serialise(document(m)));
  log(`features: wrote ${MATRIX} (${m.rows.length} features${m.built ? '' : `, ${BUILT.join(', ')} not judged without a build`})`);
  return 0;
}

/* c8 ignore next 3 -- CLI entry; main() is what the tests run */
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
