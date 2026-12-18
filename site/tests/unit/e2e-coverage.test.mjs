// The browser coverage gate, on a small fake export: a chunk with a sectioned source map whose
// sources are a client component and a shared module, V8 coverage of it, the unit suite's
// coverage, exemptions with and without a reason, and a client component no test loaded.
import { describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { encode } from '@jridgewell/sourcemap-codec';
import { CoverageReport } from 'monocart-coverage-reports';
import * as g from '../../scripts/e2e-coverage.mjs';

const CHUNK = 'function a(){return 1}\nfunction b(){return 2}\na();\nfunction c(){return 3}\nc();\n';

// A site with components/x.client.tsx (lines 1-3 shipped), src/lib/s.mjs (lines 1-2 shipped)
// and components/never.client.tsx (not shipped).
function fakeSite({ reason = 'a reason', unit = true } = {}) {
  const site = mkdtempSync(join(tmpdir(), 'cov-'));
  const chunks = join(site, 'out/_next/static/chunks');
  mkdirSync(chunks, { recursive: true });
  mkdirSync(join(site, 'components'), { recursive: true });
  mkdirSync(join(site, 'src/lib'), { recursive: true });
  writeFileSync(join(site, 'components/x.client.tsx'), `const a = 1;\nconst b = 2;\n/* v8 ignore next -- ${reason} */\nconst c = 3;\n`.replace(' -- a reason', reason ? ` -- ${reason}` : ''));
  writeFileSync(join(site, 'components/never.client.tsx'), 'export const n = 1;\n/* c8 ignore start -- kept */\nx;\n/* c8 ignore stop */\n');
  writeFileSync(join(site, 'src/lib/s.mjs'), 'export const c = 3;\nc();\n');
  writeFileSync(join(chunks, 'k.js'), `${CHUNK}//# sourceMappingURL=k.js.map\n`);
  writeFileSync(join(chunks, 'nomap.js'), CHUNK);
  writeFileSync(join(chunks, 'lost.js'), `${CHUNK}//# sourceMappingURL=gone.map\n`);
  const own = { version: 3, sources: ['turbopack:///[project]/components/x.client.tsx', 'turbopack:///[project]/node_modules/y/index.js'], sourcesContent: ['const a = 1;\nconst b = 2;\n/* v8 ignore next -- r */\nconst c = 3;\n', 'y'], names: ['a'], mappings: encode([[[0, 0, 0, 0, 0]], [[0, 0, 1, 0]], [[0, 1, 0, 0]]]) };
  const shared = { version: 3, sources: ['turbopack:///[project]/src/lib/s.mjs'], sourcesContent: ['export const c = 3;\nc();\n'], mappings: encode([[[0, 0, 0, 0]], [[0, 0, 1, 0]]]) };
  writeFileSync(join(chunks, 'k.js.map'), JSON.stringify({ version: 3, sources: [], sections: [{ offset: { line: 0, column: 0 }, map: own }, { offset: { line: 3, column: 0 }, map: shared }] }));
  const raw = join(site, 'coverage/e2e/raw');
  mkdirSync(raw, { recursive: true });
  const at = (s) => CHUNK.indexOf(s);
  const entry = (file) => g.slim({
    url: `http://localhost:4173/homenet-public/_next/static/chunks/${file}`, source: `${CHUNK}//# sourceMappingURL=k.js.map\n`,
    functions: [
      { functionName: '', isBlockCoverage: true, ranges: [{ startOffset: 0, endOffset: CHUNK.length, count: 1 }] },
      { functionName: 'b', isBlockCoverage: true, ranges: [{ startOffset: at('function b'), endOffset: at('a();'), count: 0 }] },
      { functionName: 'c', isBlockCoverage: true, ranges: [{ startOffset: at('function c'), endOffset: at('c();'), count: 0 }] },
    ],
  });
  writeFileSync(join(raw, '1.json'), JSON.stringify([entry('k.js'), entry('nomap.js'), entry('lost.js'), entry('missing.js')]));
  writeFileSync(join(raw, '2.json'), JSON.stringify([entry('k.js')]));
  if (unit) {
    writeFileSync(join(site, 'unit.json'), JSON.stringify({
      [join(site, 'src/lib/s.mjs')]: { statementMap: { 0: { start: { line: 1 } }, 1: { start: { line: 2 } } }, s: { 0: 1, 1: 0 } },
    }));
  }
  return { site, raw, out: join(site, 'out'), unit: join(site, 'unit.json') };
}

describe('e2e coverage', () => {
  it('finds every client component, shipped or not', () => {
    const { site } = fakeSite();
    expect(g.clientFiles(site)).toEqual([join(site, 'components/never.client.tsx'), join(site, 'components/x.client.tsx')]);
    expect(g.clientFiles().length).toBeGreaterThan(10);
    expect(g.isClient('a.client.ts')).toBe(true);
    expect(g.isClient('a.ts')).toBe(false);
  });

  it('maps a chunk through its own sourceMappingURL, flattening a sectioned map', () => {
    const { out } = fakeSite();
    const map = g.sourceMapOf('http://h/homenet-public/_next/static/chunks/k.js', out);
    expect(map.sources).toHaveLength(3);
    expect(map.mappings.split(';')).toHaveLength(5);
    expect(g.sourceMapOf('http://h/other.js', out)).toBe(null);
    expect(g.sourceMapOf('http://h/_next/static/chunks/missing.js', out)).toBe(null);
    expect(g.sourceMapOf('http://h/_next/static/chunks/nomap.js', out)).toBe(null);
    expect(g.sourceMapOf('http://h/_next/static/chunks/lost.js', out)).toBe(null);
    const plain = { version: 3, sources: ['a'], mappings: 'AAAA' };
    expect(g.flatten(plain)).toBe(plain);
    expect(g.sourcePath('turbopack:///[project]/components/a.tsx', '/s')).toBe('/s/components/a.tsx');
    expect(g.sourcePath('turbopack:///[project]/node_modules/a.js', '/s')).toBe(null);
    expect(g.sourcePath('webpack://x', '/s')).toBe(null);
  });

  it('reads exemptions with their reasons', () => {
    const { site } = fakeSite();
    expect(g.exemptions(join(site, 'components/x.client.tsx'))).toEqual([{ file: join(site, 'components/x.client.tsx'), line: 3, reason: 'a reason', lines: [4] }]);
    expect(g.exemptions(join(site, 'components/never.client.tsx'))[0]).toMatchObject({ line: 2, reason: 'kept', lines: [3] });
  });

  it('stores an entry without its text, and restores the same entry from the export', async () => {
    const { site, raw, out } = fakeSite();
    const text = readFileSync(join(out, '_next/static/chunks/k.js'), 'utf8');
    const stored = JSON.parse(readFileSync(join(raw, '2.json'), 'utf8'))[0];
    const full = { url: stored.url, functions: stored.functions, source: text };
    expect(g.slim(full)).toEqual(stored);
    expect('source' in stored).toBe(false);
    const chunk = g.chunkOf(stored.url, out);
    // What the gate hands to the mapping is, field for field, the entry with its text stored.
    expect(g.restore(stored, chunk)).toEqual({ ...full, sourceMap: chunk.sourceMap });
    const direct = async (entry) => {
      const mcr = new CoverageReport({ name: 't', outputDir: join(site, 'direct'), reports: [['none']], logging: 'error', sourceFilter: (p) => Boolean(g.sourcePath(p, site)) });
      await mcr.add([entry]);
      return Object.fromEntries((await mcr.generate()).files.map((f) => [g.sourcePath(f.sourcePath, site), f.data.lines]));
    };
    writeFileSync(join(raw, '1.json'), '[]');
    const kept = await direct({ ...full, sourceMap: chunk.sourceMap });
    const restored = await g.browserLines(raw, out, site);
    expect(Object.keys(restored).length).toBeGreaterThan(0);
    expect(restored).toEqual(kept);
    // The function that did not run still reports its line.
    expect(restored[join(site, 'components/x.client.tsx')][2]).toBe(0);
  });

  it('counts nothing from an entry the browser gave no text for, as before', async () => {
    const { site, raw, out } = fakeSite();
    const { sourceHash, ...bare } = JSON.parse(readFileSync(join(raw, '2.json'), 'utf8'))[0];
    expect(sourceHash).toMatch(/^[0-9a-f]{16}$/);
    expect(g.slim(bare)).toEqual(bare);
    const before = await g.browserLines(raw, out, site);
    writeFileSync(join(raw, '3.json'), JSON.stringify([bare]));
    expect(await g.browserLines(raw, out, site)).toEqual(before);
    writeFileSync(join(raw, '1.json'), '[]');
    writeFileSync(join(raw, '2.json'), '[]');
    expect(await g.browserLines(raw, out, site)).toEqual({});
  });

  it('refuses a chunk whose text is not the one the browser ran, by name', async () => {
    const { site, raw, out } = fakeSite();
    const at = join(out, '_next/static/chunks/k.js');
    writeFileSync(at, ` ${readFileSync(at, 'utf8')}`);
    await expect(g.browserLines(raw, out, site)).rejects.toThrow(/k\.js in the export is not the chunk the browser ran/);
  });

  it('gates client components on the browser, shared sources on browser plus unit', async () => {
    const { site, raw, out, unit } = fakeSite();
    const rows = await g.lineCoverage({ raw, out, site, unit });
    const by = Object.fromEntries(rows.map((r) => [r.file.slice(site.length + 1), r]));
    expect(by['components/never.client.tsx']).toMatchObject({ pct: 0, missing: ['not loaded'] });
    expect(by['components/x.client.tsx'].missing).toEqual([2]);
    expect(by['src/lib/s.mjs']).toMatchObject({ pct: 100, missing: [], client: false });
    expect(g.unitMissing(null, 'x')).toBe(null);
    const none = await g.lineCoverage({ raw: join(site, 'nothing'), out, site, unit: join(site, 'no.json') });
    expect(none.every((r) => r.pct === 0)).toBe(true);
  });

  it('fails a shared source no test ran, and one the unit suite never saw', async () => {
    const { site, raw, out, unit } = fakeSite();
    writeFileSync(unit, JSON.stringify({ [join(site, 'src/lib/s.mjs')]: { statementMap: { 0: { start: { line: 1 } }, 1: { start: { line: 1 } }, 2: { start: { line: 9 } } }, s: { 0: 0, 1: 1, 2: 0 } } }));
    const rows = await g.lineCoverage({ raw, out, site, unit });
    expect(rows.find((r) => r.file.endsWith('s.mjs'))).toMatchObject({ missing: [9] });
    const bare = fakeSite({ unit: false });
    const r2 = await g.lineCoverage({ raw: bare.raw, out: bare.out, site: bare.site, unit: bare.unit });
    expect(r2.find((r) => r.file.endsWith('s.mjs')).missing[0]).toMatch(/run yarn test first/);
  });

  it('prints every exemption, refuses one without a reason, and cleans up', async () => {
    const log = [];
    const err = [];
    const io = { log: (m) => log.push(m), err: (m) => err.push(m) };
    const a = fakeSite();
    expect(await g.main(['--min', '50'], { env: {}, ...io, ...a })).toBe(1);
    expect(log).toContain('exempt components/x.client.tsx:3 -- a reason');
    expect(err.some((m) => m.startsWith('BELOW components/never.client.tsx: 0.0%'))).toBe(true);
    expect(log.some((m) => m.startsWith('components/x.client.tsx: 50.0%'))).toBe(true);
    expect(log.at(-1)).toMatch(/2 client components and 1 shared sources, 1 failing \(min 50%\)/);
    const b = fakeSite({ reason: '' });
    expect(await g.main(['--clean'], { env: {}, ...io, ...b })).toBe(1);
    expect(err.some((m) => m.startsWith('EXEMPTION WITHOUT A REASON components/x.client.tsx:3'))).toBe(true);
    expect(existsSync(b.raw)).toBe(false);
    expect(await g.main([], { env: { BASE_URL: 'https://x' }, ...io })).toBe(0);
    expect(log.at(-1)).toBe('e2e coverage: production run, nothing collected');
    const c = fakeSite();
    expect(await g.main(['--clean'], { env: {}, log: () => {}, err: () => {}, site: c.site, out: c.out, unit: c.unit })).toBe(1);
  });
});
