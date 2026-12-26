// The bilingual model (src/lib/bilingual.mjs) and its gate (scripts/bilingual-gate.mjs): a page's
// main content is Czech and English, no prose block left in one language. Pure HTML fixtures for
// the model; for the gate, an export where every route file holds the same fixture, as ia.test.
import { describe, expect, it } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { entities } from '../../src/lib/routes.mjs';
import { routeTable } from '../../src/lib/site.mjs';
import { readData, rootOf } from '../../src/lib/source.mjs';
import { readDocs } from '../../src/lib/docs-source.mjs';
import * as b from '../../src/lib/bilingual.mjs';
import * as g from '../../scripts/bilingual-gate.mjs';

const cz = 'Toto je český odstavec o síti a strojích, který má dost písmen na měření jazyka.';
const en = 'This is an English paragraph about the network and machines, with enough letters too.';
const bi = (c = cz, e = en) => `<p><span lang="cs">${c}</span><span lang="en" class="x">${e}</span></p>`;
const main = (inner) => `<main>${inner}</main>`;
const BILINGUAL = main(bi());
const ENGLISH = main(`<p>${en} ${en} The network has many machines and each one is measured.</p>`);

describe('bit strings', () => {
  it('reads a balanced "cs / en" string, not an incidental slash or a one-language run', () => {
    expect(b.isBitString('Topologie / Topology')).toBe(true);
    expect(b.isBitString('Síť podle hopů / The network by hop')).toBe(true);
    expect(b.isBitString('no slash here at all')).toBe(false);
    expect(b.isBitString('client / server model in a long English sentence that keeps going on')).toBe(false);
    expect(b.isBitString('a / b')).toBe(false); // halves too short
  });
});

describe('scan and pageState', () => {
  it('passes a balanced bilingual page', () => {
    const s = b.pageState(BILINGUAL);
    expect(s.complete).toBe(true);
    expect(s.cs).toBeGreaterThan(0);
    expect(s.en).toBeGreaterThan(0);
    expect(s.csSpans).toBe(1);
    expect(s.enSpans).toBe(1);
  });

  it('refuses an English-only page as an untranslated block', () => {
    const s = b.pageState(ENGLISH);
    expect(s.complete).toBe(false);
    expect(s.reason).toMatch(/untranslated block of \d+ letters/);
    expect(s.maxRun).toBeGreaterThanOrEqual(b.RUN_MAX);
  });

  it('counts an untagged run across inline tags as one run', () => {
    const long = 'This is a long English sentence that runs on and on with more and more words';
    const s = b.pageState(main(`<p>${long} <strong>and bold</strong> and still more plain words after it here</p>`));
    expect(s.maxRun).toBeGreaterThanOrEqual(b.RUN_MAX);
    expect(s.complete).toBe(false);
  });

  it('names the missing language when only one is present', () => {
    expect(b.pageState(main(`<p><span lang="cs">${cz} ${cz}</span></p>`)).reason).toBe('no English prose');
    expect(b.pageState(main(`<p><span lang="en">${en} ${en}</span></p>`)).reason).toBe('no Czech prose');
  });

  it('refuses two languages that are not balanced', () => {
    const s = b.pageState(main(`<p><span lang="cs">${cz} ${cz} ${cz}</span><span lang="en">short</span></p>`));
    expect(s.complete).toBe(false);
    expect(s.reason).toBe('the two languages are not balanced');
  });

  it('refuses a fragmented monolingual page even with no single long run', () => {
    const labels = Array.from({ length: 12 }, () => '<li>some english label text</li>').join('');
    const s = b.pageState(main(`<ul>${labels}</ul><p><span lang="cs">krátký</span><span lang="en">brief</span></p>`));
    expect(s.complete).toBe(false);
    expect(s.reason).toMatch(/untagged prose \d+% over \d+%/);
    expect(s.maxRun).toBeLessThan(b.RUN_MAX);
  });

  it('is vacuously complete when there is little prose', () => {
    expect(b.pageState(main('<p>Hi</p>')).complete).toBe(true);
    expect(b.pageState(main('<p>Hi</p>')).reason).toBe('little prose');
  });

  it('credits bit strings and skips tables, code, figures and headings', () => {
    const heading = `<h2>Topologie / Topology</h2>`;
    const bitLine = `<div>Nějaký delší český nadpis o topologii sítě a strojích / A fairly long English heading about the network topology and the machines</div>`;
    const table = `<table><tr><td>${en} ${en} a long english cell that would otherwise be a block</td></tr></table>`;
    const code = `<pre><code>const x = "a long english comment that is not prose at all really";</code></pre>`;
    const figure = `<figure><div data-graph-text>${en} the graph says many english things here in its text alternative</div></figure>`;
    const s = b.pageState(main(heading + bitLine + table + code + figure + bi()));
    expect(s.complete).toBe(true);
    expect(s.other).toBeLessThan(b.RUN_MAX); // the bit line and skipped subtrees added no untagged prose
  });

  it('sets aside a verbatim document marked data-lang-aside', () => {
    const body = `the governance rule reads in english on purpose and is quoted here as it stands, `
      + `a long verbatim block that would otherwise be an untranslated run of prose on the page`;
    // Without the marker this English body is a long untagged run and the page fails;
    // inside data-lang-aside it is set aside, so the bilingual chrome alone decides.
    const naked = b.pageState(main(`<dd>${body}</dd>` + bi()));
    expect(naked.complete).toBe(false);
    const aside = b.pageState(main(`<dd><span data-lang-aside>${body}</span></dd>` + bi()));
    expect(aside.complete).toBe(true);
    expect(aside.other).toBeLessThan(b.RUN_MAX);
  });

  it('reads the whole document when there is no <main>', () => {
    expect(b.mainContent('<body><p>x</p></body>')).toBe('<body><p>x</p></body>');
    expect(b.mainContent(BILINGUAL)).toBe(bi());
  });

  it('lists the monolingual pages of a route set, sorted', () => {
    const read = (f) => (f === 'a.html' ? BILINGUAL : ENGLISH);
    expect(b.monolingualPages([{ file: 'b.html' }, { file: 'a.html' }], read)).toEqual(['b.html']);
  });
});

describe('the gate script', () => {
  const root = rootOf();
  const { data, eco } = readData(root);
  const index = entities(data, eco, readDocs(root));
  const routes = routeTable(index);
  function exportWith(html) {
    const out = mkdtempSync(join(tmpdir(), 'bili-out-'));
    for (const r of routes) {
      mkdirSync(join(out, r.file, '..'), { recursive: true });
      writeFileSync(join(out, r.file), html);
    }
    return out;
  }
  const outEN = exportWith(ENGLISH);
  const outBI = exportWith(BILINGUAL);

  it('refuses a missing export', () => {
    expect(() => g.findings({ root, out: mkdtempSync(join(tmpdir(), 'bili-none-')) })).toThrow(/no export in .*: run yarn build first/);
  });

  it('finds every monolingual page of an export, with a reason', () => {
    const f = g.findings({ root, out: outEN });
    expect(f.total).toBe(routes.length);
    expect(f.pages).toHaveLength(routes.length);
    expect(f.pages).toEqual([...f.pages].sort());
    expect(f.why[f.pages[0]]).toMatch(/untranslated block/);
    expect(g.findings({ root, out: outBI }).pages).toHaveLength(0);
  });

  it('writes the baseline, passes against it, then refuses new and stale entries', () => {
    const dir = join(mkdtempSync(join(tmpdir(), 'bili-base-')), 'baselines');
    const log = [];
    const err = [];
    const io = { log: (l) => log.push(l), err: (l) => err.push(l), baselines: dir, root };
    expect(g.main(['--out', outEN, '--write-baseline'], io)).toBe(0);
    expect(log.pop()).toMatch(/wrote \d+ monolingual page/);
    expect(g.main(['--out', outEN], io)).toBe(0); // passes its own baseline
    expect(log.pop()).toMatch(/still one language only/);
    expect(g.main(['--out', outBI], io)).toBe(1); // every baselined page is now bilingual: stale
    expect(err.join('\n')).toMatch(/baseline entry\(ies\) now bilingual, remove them/);
  });

  it('refuses a newly monolingual page against an empty baseline', () => {
    const { lines, code } = g.gate({ pages: ['new.html'], total: 1, why: { 'new.html': 'no Czech prose' } }, mkdtempSync(join(tmpdir(), 'bili-empty-')));
    expect(code).toBe(1);
    expect(lines[1]).toMatch(/refused: 1 newly monolingual page\(s\).*new\.html \(no Czech prose\)/);
  });

  it('reads a missing baseline as empty, and reports an error as exit code 2', () => {
    const err = [];
    expect(g.main(['--out', mkdtempSync(join(tmpdir(), 'bili-none-'))], { err: (l) => err.push(l), log: () => {} })).toBe(2);
    expect(err[0]).toMatch(/^bilingual gate: no export/);
  });

  it('passes the real export the build wrote, against its baseline', () => {
    const { code } = g.gate(g.findings());
    expect(code).toBe(0);
  });
});
