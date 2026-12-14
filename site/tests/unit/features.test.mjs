// The feature existence matrix (scripts/features.mjs): the records it reads, each column it
// judges, the gate's findings and baseline, the committed features.json and every flag of the
// command line, on fixture trees (fixture()) and on this repository.
import { afterEach, describe, expect, it } from 'vitest';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import * as F from '../../scripts/features.mjs';

const ROOT = resolve(F.SITE, '..');
// The registry lives under .ai, which the public export leaves out: there the matrix is judged
// already, and the tests above prove how the gate reads such a tree.
const PRIVATE = existsSync(join(ROOT, F.FEATURES));
const roots = [];
const tree = (change) => { const r = F.fixture(change); roots.push(r); return r; };
afterEach(() => { while (roots.length) rmSync(roots.pop(), { recursive: true, force: true }); });
const quiet = () => ({ log: [], err: [] });
const io = (q, extra = {}) => ({ log: (s) => q.log.push(s), err: (s) => q.err.push(s), run: () => { throw new Error('no git'); }, env: {}, ...extra });

describe('a record', () => {
  it('reads the front matter, its parts and its reasons', () => {
    const root = tree();
    const [alpha, beta] = F.readRecords(root);
    expect(alpha).toMatchObject({ id: 'alpha', title: 'The alpha', short: 'The alpha', rules: ['project.x'], docs: ['site/README.md'],
      page: 'network', words: ['alpha words'], tools: ['what_if'], api: ['api/links.json'], reasons: {}, errors: [] });
    expect(beta.reasons).toEqual({ api: 'a fixture with nothing to serve' });
    expect(F.frontMatter('no front matter')).toBeNull();
    expect(F.section('# nothing', 'Made of')).toEqual({});
  });

  it('names every problem of its shape', () => {
    const r = F.readRecord('x/other.md', '---\nschema: feature/v0\nid: wrong\n---\n\n## Existence\n\n- api and mcp: not applicable, a reason long enough\n- colour: not applicable, no such column here\n');
    expect(r.errors).toEqual([
      'front matter: schema is not feature/v1', 'front matter: the id is not the file name',
      '## Made of: no `- Page:`', '## Made of: no `- Words:`', '## Existence: colour is no column (tested, documented, enforced, landing, deployed, explained, interactive, api)',
    ]);
    expect(r.reasons).toEqual({ api: 'a reason long enough' });
    expect(F.readRecord('x/none.md', 'body only').errors[0]).toBe('front matter: schema is not feature/v1');
  });

  it('has no records in a tree without the registry (the public export)', () => {
    const root = tree({ [`${F.FEATURES}/alpha.md`]: null, [`${F.FEATURES}/beta.md`]: null, '.ai/repo/rules/project/x.v1.md': null });
    rmSync(join(root, '.ai'), { recursive: true, force: true });
    expect(F.readRecords(root)).toBeNull();
    expect(F.matrix(root)).toBeNull();
    expect(F.ruleIds(root)).toEqual(new Set());
  });
});

describe('the cells', () => {
  it('judges every column of a whole fixture, with its evidence', () => {
    const m = F.matrix(tree());
    expect(m.built).toBe(true);
    const [alpha, beta] = m.rows;
    expect(Object.values(alpha.cells).map((c) => c.state)).toEqual(Array(8).fill('ok'));
    expect(alpha.cells.tested.evidence[0]).toEqual({ text: 'site/tests/alpha.spec.mjs', href: expect.stringContaining('/blob/') });
    expect(alpha.cells.enforced.evidence).toEqual([{ text: 'project.x' }]);
    expect(alpha.cells.api.evidence).toEqual([{ text: 'tool what_if' }, { text: 'api/links.json', api: 'api/links.json' }]);
    expect(beta.cells.api).toEqual({ state: 'na', evidence: [], reason: 'a fixture with nothing to serve' });
  });

  it('judges no built column without a build, and keeps a reason there', () => {
    const root = tree({ [`${F.FEATURES}/beta.md`]: readFileSync(join(tree(), F.FEATURES, 'beta.md'), 'utf8').replace('- api:', '- landing: not applicable, a fixture without a landing\n- api:') });
    rmSync(join(root, 'site/out'), { recursive: true });
    const m = F.matrix(root);
    expect(m.built).toBe(false);
    expect(m.rows[0].cells.landing).toEqual({ state: 'unjudged', evidence: [], looked: 'no build (out/): not judged' });
    expect(m.rows[1].cells.landing.state).toBe('na');
    expect(F.findings(m, { alpha: ['landing'] })).toEqual([]);
    expect(F.shrunk(m, { alpha: ['landing', 'tested'] })).toEqual({ alpha: ['landing'] });
  });

  it('finds a gap in every column', () => {
    const root = tree({
      'site/tests/alpha.spec.mjs': 'nothing named\n', '.ai/repo/rules/project/x.v1.md': '---\nid: project.y\n---\n',
      'site/components/pages/Network.tsx': 'no view\n', 'site/out/network.html': '<main>nothing</main>', 'site/out/sitemap.xml': '',
    });
    const [alpha] = F.matrix(root).rows;
    expect(Object.entries(alpha.cells).filter(([, c]) => c.state === 'gap').map(([k]) => k))
      .toEqual(['tested', 'enforced', 'deployed', 'explained', 'interactive']);
    const missing = tree({ 'site/out/network.html': null, [`${F.FEATURES}/alpha.md`]: readFileSync(join(tree(), F.FEATURES, 'alpha.md'), 'utf8').replace('- Tools: what_if', '- Tools: no_such_tool') });
    const [a] = F.matrix(missing).rows;
    expect([a.cells.explained.state, a.cells.api.state]).toEqual(['gap', 'gap']);
  });

  it('reads a catalogue page through the catalogue and its sections, and the landing as linked', () => {
    const record = (page, views) => readFileSync(join(tree(), F.FEATURES, 'alpha.md'), 'utf8').replace('- Page: network', `- Page: ${page}`)
      .replace('site/components/pages/network/View.client.tsx', views);
    const root = tree({
      [`${F.FEATURES}/alpha.md`]: record('machines.html', 'site/components/sections/Ego.client.tsx'),
      [`${F.FEATURES}/beta.md`]: record('overview', 'site/components/pages/overview/Preview.client.tsx').replace('id: alpha', 'id: beta'),
      'site/components/pages/Catalogue.tsx': "import { Sections } from '../sections/Sections';\n",
      'site/components/sections/Sections.tsx': "import { Ego } from './Ego.client';\n",
      'site/components/sections/Ego.client.tsx': "'use client';\n",
      'site/components/pages/Overview.tsx': "import { Sections } from '../sections/Sections';\nimport { Gone } from '../sections/Gone';\nimport { Preview } from './overview/Preview.client';\n",
      'site/components/pages/overview/Preview.client.tsx': "'use client';\n",
      'site/out/index.html': '<main>alpha words</main><a href="machines.html?q=1">x</a>',
      'site/out/sitemap.xml': '<loc>https://x/</loc><loc>https://x/machines.html</loc>',
    });
    const [alpha, beta] = F.matrix(root).rows;
    expect(alpha.page).toBe('machines.html');
    expect([alpha.cells.interactive.state, alpha.cells.landing.state, alpha.cells.deployed.state]).toEqual(['ok', 'ok', 'ok']);
    expect(beta.page).toBe(F.LANDING);
    expect([beta.cells.interactive.state, beta.cells.landing.state, beta.cells.deployed.state]).toEqual(['ok', 'ok', 'ok']);
    expect(F.pageFile('nowhere.html')).toBe('nowhere.html');
    const lost = tree({ [`${F.FEATURES}/alpha.md`]: record('nowhere.html', 'site/components/pages/network/View.client.tsx') });
    expect(F.matrix(lost).rows[0].cells.interactive.state).toBe('gap');
  });

  it('knows the API files FILES writes and the text of a page', () => {
    expect(F.servedApi('api/entities/machines.json')).toBe(true);
    expect(F.servedApi('api/hosts/{name}.json')).toBe(false);
    expect(F.servedApi('api/nothing.json')).toBe(false);
    expect(F.mainText('<html><main><p>a</p>b</main></html>')).toBe(' a b');
    expect(F.mainText('<p>none</p>')).toBe('');
  });
});

describe('the gate', () => {
  it('passes its own test, and fails a case that no longer holds', () => {
    const log = [];
    expect(F.selfTest((s) => log.push(s))).toEqual([]);
    expect(log).toHaveLength(F.CASES.length);
    F.CASES.push({ name: 'a broken case', change: {}, expect: [/never/] });
    try {
      expect(F.selfTest()).toEqual(['a broken case']);
      const q = quiet();
      expect(F.main(['--self-test'], io(q))).toBe(1);
      expect(q.err[0]).toContain('a broken case');
    } finally {
      F.CASES.pop();
    }
  });

  it('names a baseline entry for no feature or no column', () => {
    const m = F.matrix(tree());
    expect(F.findings(m, { ghost: ['tested'], alpha: ['colour'] })).toEqual([
      `${F.BASELINE}: ghost:tested names no feature or no column`, `${F.BASELINE}: alpha:colour names no feature or no column`,
    ]);
    expect(F.findings({ built: true, rows: [{ ...m.rows[0], errors: ['bad'] }] }, {})).toEqual([`${F.FEATURES}/alpha.md: bad`]);
  });

  it('reads the baseline of the base commit, or none', () => {
    const run = (_cmd, args) => (args[0] === 'merge-base' ? 'abc\n' : JSON.stringify({ gaps: { alpha: ['tested'] } }));
    expect(F.baseBaseline('/x', {}, run)).toEqual({ alpha: ['tested'] });
    const seen = [];
    F.baseBaseline('/x', { FEATURES_BASE: 'main' }, (_c, args) => { seen.push(args); return '{"gaps":{}}'; });
    expect(seen).toEqual([['show', `main:${F.BASELINE}`]]);
    expect(F.baseBaseline('/x', {}, () => { throw new Error('no git'); })).toBeNull();
  });

  it('writes, checks, shrinks and initialises on a tree', () => {
    const root = tree({ 'site/README.md': 'The beta words.\n' });
    let q = quiet();
    expect(F.main(['--check'], io(q, { root }))).toBe(1);
    expect(q.err).toContain(`features: ${F.FEATURES}/alpha.md: documented is a new gap (every named document exists and names the feature); give it its evidence, or a reason under ## Existence`);
    expect(q.err).toContain(`features: ${F.MATRIX}: stale; run yarn features, then build again`);
    expect(q.log).toContain('not applicable: beta api: a fixture with nothing to serve');
    expect(F.main(['--init'], io(quiet(), { root }))).toBe(0);
    expect(F.readBaseline(root)).toEqual({ alpha: ['documented'] });
    q = quiet();
    expect(F.main(['--init'], io(q, { root }))).toBe(1);
    expect(q.err[0]).toContain('only shrinks');
    expect(F.main([], io(quiet(), { root }))).toBe(0);
    expect(F.readMatrix(root).features.map((x) => x.id)).toEqual(['alpha', 'beta']);
    q = quiet();
    expect(F.main(['--check'], io(q, { root }))).toBe(0);
    expect(q.log.at(-1)).toBe('features: the matrix holds (2 features, 1 known gaps)');
    // The grown baseline is refused against the base commit's.
    const run = (_c, args) => (args[0] === 'merge-base' ? 'abc' : JSON.stringify({ gaps: {} }));
    q = quiet();
    expect(F.main(['--check'], io(q, { root, run }))).toBe(1);
    expect(q.err).toEqual([`features: ${F.BASELINE}: alpha:documented was added; the baseline only shrinks`]);
    // The gap is paid: the baseline must shrink, and --shrink writes it.
    writeFileSync(join(root, 'site/README.md'), 'The alpha words and the beta words.\n');
    expect(F.main([], io(quiet(), { root }))).toBe(0);
    q = quiet();
    expect(F.main(['--check'], io(q, { root }))).toBe(1);
    expect(q.err[0]).toContain('alpha:documented is no longer a gap');
    expect(F.main(['--shrink'], io(quiet(), { root }))).toBe(0);
    expect(F.readBaseline(root)).toEqual({});
    expect(JSON.parse(readFileSync(join(root, F.BASELINE), 'utf8')).description).toContain('only shrinks');
  });

  it('says what it could not judge without a build', () => {
    const root = tree();
    rmSync(join(root, 'site/out'), { recursive: true });
    const q = quiet();
    expect(F.main([], io(q, { root }))).toBe(0);
    expect(q.log[0]).toContain('not judged without a build');
    const c = quiet();
    expect(F.main(['--check'], io(c, { root }))).toBe(0);
    expect(c.log).toContain('features: no build (site/out/): landing, deployed, explained not judged');
  });

  it('only checks the shape of features.json where the registry is not (the public export)', () => {
    const root = tree();
    rmSync(join(root, '.ai'), { recursive: true });
    let q = quiet();
    expect(F.main(['--check'], io(q, { root }))).toBe(1);
    expect(q.err).toEqual([`features: ${F.MATRIX}: missing or empty, and this tree has no ${F.FEATURES} to judge`]);
    writeFileSync(join(root, F.MATRIX), JSON.stringify({ features: [{ id: 'a' }] }));
    q = quiet();
    expect(F.main(['--check'], io(q, { root }))).toBe(0);
    expect(q.log).toEqual([`features: no ${F.FEATURES} in this tree (the public export); ${F.MATRIX} was judged in the private repository`, 'features: the matrix holds (judged elsewhere)']);
    q = quiet();
    expect(F.main([], io(q, { root }))).toBe(1);
    expect(q.err[0]).toContain('run it in the private repository');
  });
});

describe.runIf(PRIVATE)('this repository', () => {
  it('holds its gate, with a features.json that matches the registry and the build it was judged on', () => {
    const doc = F.readMatrix(ROOT);
    expect(doc.description).toBeTruthy();
    expect(doc.columns.map((c) => c.key)).toEqual(F.COLUMNS.map((c) => c.key));
    expect(doc.features.map((x) => x.id)).toEqual(F.readRecords(ROOT).map((r) => r.id));
    for (const x of doc.features) expect(Object.keys(x.cells)).toEqual(F.COLUMNS.map((c) => c.key));
    // Every record is well formed; the gate itself runs on the build in yarn verify (features:check).
    expect(F.readRecords(ROOT).flatMap((r) => r.errors)).toEqual([]);
  });

  it('runs the command line on this repository with its defaults', () => {
    const saved = readFileSync(join(ROOT, F.MATRIX), 'utf8');
    try {
      const q = quiet();
      expect(F.main([], { log: (s) => q.log.push(s) })).toBe(0);
      expect(q.log[0]).toMatch(/^features: wrote site\/features.json/);
    } finally {
      writeFileSync(join(ROOT, F.MATRIX), saved);
    }
  });
});
