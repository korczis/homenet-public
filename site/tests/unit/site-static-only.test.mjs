// Rule project.site-static-only: the site needs no server of ours. The export is static
// (output: 'export', every dynamic route fixed at build time), there is no API route, middleware
// or server function anywhere, and every fetch the browser code makes goes to a relative path,
// which a flat X.html page resolves under the site's base. A fetch of a variable names the file
// it comes from below, with the reason that variable is a relative path. The browser half of the
// evidence is tests/e2e/offline.spec.mjs (every request goes under the base).
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import config from '../../next.config.mjs';

const SITE = fileURLToPath(new URL('../../', import.meta.url));
const ROOTS = ['app', 'components', 'src'];

// A fetch of a variable, per file: the expression, and why it is a relative path.
export const RELATIVE = {
  'components/webmcp/runtime.client.ts': { path: 'json() is called only with the literals data/homenet.json and data/ecosystem.json' },
  'components/pages/query/Console.client.tsx': { 't.file': 'api/entities/<table>.json, built by Query.tsx from the registry' },
  'components/pages/api/TryIt.client.tsx': { file: 'an OpenAPI path with its leading slash removed, built by Api.tsx' },
  'scripts/browser.mjs': { req: 'the service worker only answers requests under its own scope' },
};

function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)]));
}

export const sources = (site = SITE) => [...ROOTS.flatMap((r) => walk(join(site, r))), join(site, 'scripts/browser.mjs')]
  .filter((f) => /\.(m?js|tsx?)$/.test(f));

const uncomment = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

// Every fetch() of a file and its first argument, as written.
export function fetches(text) {
  return [...uncomment(text).matchAll(/\bfetch\(\s*([^,)]+)/g)].map((m) => m[1].trim());
}

// Why a fetch argument is refused, or null: a literal must be relative, a variable must be listed.
export function refusal(file, arg) {
  const literal = /^(['"`])(.*)$/s.exec(arg);
  if (literal) return /^(\/|https?:|\$\{)/.test(literal[2]) ? `${file}: fetch(${arg}) leaves the base` : null;
  return RELATIVE[file]?.[arg] ? null : `${file}: fetch(${arg}) of a variable no entry of RELATIVE explains`;
}

describe('project.site-static-only', () => {
  it('exports a static site under the Pages base', () => {
    expect(config.output).toBe('export');
    expect(config.basePath).toBe('/homenet-public');
  });

  it('has no API route, middleware or server function, and every dynamic route is fixed', () => {
    const all = sources();
    const names = all.map((f) => relative(SITE, f));
    expect(names.filter((f) => /(^|\/)route\.(m?js|tsx?)$/.test(f))).toEqual([]);
    for (const f of ['middleware', 'proxy', 'instrumentation']) {
      for (const ext of ['js', 'mjs', 'ts']) expect(existsSync(join(SITE, `${f}.${ext}`)), `${f}.${ext}`).toBe(false);
    }
    for (const f of all) {
      const text = uncomment(readFileSync(f, 'utf8'));
      expect(text, relative(SITE, f)).not.toMatch(/^\s*['"]use server['"]/m);
      expect(text, relative(SITE, f)).not.toMatch(/from ['"]next\/(headers|server)['"]/);
      expect(text, relative(SITE, f)).not.toMatch(/export const (dynamic|revalidate)\b/);
    }
    for (const f of names.filter((n) => /\[[^\]]+\]\/page\.tsx$/.test(n))) {
      expect(readFileSync(join(SITE, f), 'utf8'), f).toMatch(/export const dynamicParams = false/);
    }
  });

  it('fetches only relative paths', () => {
    const refused = sources().flatMap((f) => fetches(readFileSync(f, 'utf8')).map((a) => refusal(relative(SITE, f), a))).filter(Boolean);
    expect(refused).toEqual([]);
    for (const [file, args] of Object.entries(RELATIVE)) {
      const found = fetches(readFileSync(join(SITE, file), 'utf8'));
      for (const a of Object.keys(args)) expect(found, `${file} still fetches ${a}`).toContain(a);
    }
  });

  it('refuses an absolute or rooted fetch and an unexplained variable', () => {
    expect(fetches("// fetch('/x')\nfetch('a.json'); fetch(`api/${n}.json`, {}); fetch(url)")).toEqual(["'a.json'", '`api/${n}.json`', 'url']);
    expect(refusal('x.ts', "'a.json'")).toBeNull();
    expect(refusal('x.ts', "'/api/a.json'")).toMatch(/leaves the base/);
    expect(refusal('x.ts', '"https://example.test/a"')).toMatch(/leaves the base/);
    expect(refusal('x.ts', '`${base}a.json`')).toMatch(/leaves the base/);
    expect(refusal('x.ts', 'url')).toMatch(/no entry of RELATIVE/);
    expect(refusal('components/pages/api/TryIt.client.tsx', 'file')).toBeNull();
  });
});
