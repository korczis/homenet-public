import { describe, expect, it } from 'vitest';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import * as c from '../../scripts/e2e-coverage.mjs';

const file = join(c.SITE, 'src/client/pages/overview.mjs');
const source = readFileSync(file, 'utf8');

function raw(count) {
  const dir = mkdtempSync(join(tmpdir(), 'cov-'));
  mkdirSync(join(dir, 'raw'));
  const entry = (url) => ({ url, source, functions: [{ functionName: '', isBlockCoverage: true, ranges: [{ startOffset: 0, endOffset: source.length, count }] }] });
  writeFileSync(join(dir, 'raw', 'a.json'), JSON.stringify([
    entry('http://localhost:4173/homenet-public/js/client/pages/overview.mjs'),
    entry('http://localhost:4173/homenet-public/js/client/pages/gone.mjs'),
    entry('http://localhost:4173/homenet-public/vendor/echarts.mjs'),
  ]));
  return join(dir, 'raw');
}

describe('e2e coverage', () => {
  it('maps served modules to their sources', () => {
    expect(c.toSource('http://h/base/js/client/app.mjs')).toBe(join(c.SITE, 'src/client/app.mjs'));
    expect(c.toSource('http://h/base/vendor/p5.mjs')).toBeNull();
    expect(c.sourceFiles()).toContain(file);
  });

  it('computes line coverage, counting a module never loaded as 0%', async () => {
    const rows = await c.lineCoverage(raw(1), [file, join(c.SITE, 'src/client/app.mjs')]);
    expect(rows[0]).toMatchObject({ file, pct: 100, missing: [] });
    expect(rows[1]).toMatchObject({ pct: 0, missing: ['not loaded'] });
    const none = await c.lineCoverage(join(tmpdir(), 'no-such-dir'), [file]);
    expect(none[0].pct).toBe(0);
  });

  it('gates, skips production runs, and cleans up', async () => {
    const log = [];
    const io = { env: {}, log: (m) => log.push(m), err: (m) => log.push(m) };
    expect(await c.main([], { ...io, raw: raw(1), files: [file] })).toBe(0);
    const zero = raw(0);
    expect(await c.main(['--min', '50', '--clean'], { ...io, raw: zero, files: [file] })).toBe(1);
    expect(log.join('\n')).toMatch(/BELOW src\/client\/pages\/overview\.mjs: 0\.0% \(missing/);
    expect(existsSync(zero)).toBe(false);
    expect(await c.main([], { ...io, env: { BASE_URL: 'https://x/' } })).toBe(0);
    expect(await c.main([], { log: () => {}, err: () => {}, env: {}, raw: raw(1) })).toBe(1);
  });

  it('gates what the build serves, shared modules with the unit suite', async () => {
    const dist = mkdtempSync(join(tmpdir(), 'dist-'));
    mkdirSync(join(dist, 'js/lib'), { recursive: true });
    writeFileSync(join(dist, 'js/lib/model.mjs'), '');
    const gated = c.gatedFiles(dist);
    const model = join(c.SITE, 'src/lib/model.mjs');
    expect(gated).toContain(model);
    expect(gated).toContain(file);
    expect(c.toSource('/js/lib/model.mjs')).toBe(model);
    expect(c.isShared(model)).toBe(true);
    const noUnit = await c.lineCoverage(raw(1), [model], join(tmpdir(), 'no-such.json'));
    expect(noUnit[0].missing[0]).toMatch(/run yarn test first/);
    const dir = mkdtempSync(join(tmpdir(), 'unit-'));
    const fc = (count) => ({
      path: model, statementMap: { 0: { start: { line: 1, column: 0 }, end: { line: 1, column: 5 } }, 1: { start: { line: 2, column: 0 }, end: { line: 2, column: 5 } } },
      fnMap: {}, branchMap: {}, s: { 0: count, 1: 0 }, f: {}, b: {},
    });
    writeFileSync(join(dir, 'u.json'), JSON.stringify({ [model]: fc(1) }));
    const [row] = await c.lineCoverage(join(tmpdir(), 'no-such-dir'), [model], join(dir, 'u.json'));
    expect(row).toMatchObject({ shared: true, browser: 0, missing: [2] });
    writeFileSync(join(dir, 'other.json'), JSON.stringify({ '/elsewhere.mjs': { ...fc(1), path: '/elsewhere.mjs' } }));
    const [empty] = await c.lineCoverage(join(tmpdir(), 'no-such-dir'), [model], join(dir, 'other.json'));
    expect(empty.pct).toBe(100);
  });

  it('lists every exemption with its reason and refuses one without', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ex-'));
    const good = join(dir, 'good.mjs');
    const bad = join(dir, 'bad.mjs');
    writeFileSync(good, 'a;\n/* c8 ignore next -- a written reason */\nb;\n');
    writeFileSync(bad, '/* c8 ignore next */\nb;\n');
    expect(c.exemptions([good, bad])).toEqual([
      { file: good, line: 2, reason: 'a written reason' },
      { file: bad, line: 1, reason: '' },
    ]);
    const log = [];
    const io = { env: {}, log: (m) => log.push(m), err: (m) => log.push(m), raw: raw(1) };
    expect(await c.main([], { ...io, files: [file, good] })).toBe(1);
    expect(log.join('\n')).toMatch(/exemptions: 1\nexempt .*good\.mjs:2 -- a written reason/);
    log.length = 0;
    expect(await c.main([], { ...io, files: [bad] })).toBe(1);
    expect(log.join('\n')).toMatch(/EXEMPTION WITHOUT A REASON .*bad\.mjs:1/);
    log.length = 0;
    expect(await c.main([], { ...io, files: [file] })).toBe(0);
    expect(log[0]).toBe('exemptions: none');
  });
});
