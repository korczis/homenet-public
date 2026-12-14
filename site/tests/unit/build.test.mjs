import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import * as b from '../../scripts/build.mjs';
import { PAGES } from '../../src/lib/pages.mjs';
import { KINDS, entities } from '../../src/lib/routes.mjs';

describe('build', () => {
  it('reads the commit from the environment, git, or gives up', () => {
    expect(b.commitOf({ SITE_COMMIT: 's', GITHUB_SHA: 'g' })).toBe('s');
    expect(b.commitOf({ GITHUB_SHA: 'g' })).toBe('g');
    const repo = mkdtempSync(join(tmpdir(), 'git-'));
    const git = (...a) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', ...a]);
    git('init', '-q');
    git('commit', '-q', '--allow-empty', '-m', 'c');
    expect(b.commitOf({}, repo)).toBe(git('rev-parse', 'HEAD').toString().trim());
    expect(b.commitOf({}, '/nonexistent-dir')).toBe('unknown');
  });

  it('renders every page from the data', () => {
    const { data, eco } = b.readData();
    const pages = b.renderPages(data, eco, { schema: data.schema, commit: 'c' });
    const files = [...PAGES.map((p) => p.file), ...KINDS.map((k) => k.index), ...[...entities(data, eco).values()].map((e) => e.file)];
    expect(Object.keys(pages)).toEqual(files);
    expect(pages['host-core.html']).toContain('"@type":"Thing"');
    expect(pages['machines.html']).toContain('data-table-search');
    expect(b.sitemap(['index.html', 'a.html'])).toMatch(/<loc>https:\/\/korczis\.github\.io\/homenet-public\/<\/loc>[\s\S]*a\.html/);
  });

  it('writes the whole site, assets included', async () => {
    const out = join(mkdtempSync(join(tmpdir(), 'build-')), 'dist');
    const log = [];
    expect(await b.main(['--out', out], { log: (m) => log.push(m) })).toBe(0);
    expect(log[0]).toMatch(/built \d{3} pages/);
    for (const f of ['sitemap.xml', 'robots.txt', 'data/search.json', 'api/openapi.json', 'api/health.json', 'llms.txt', 'host-core.html', 'machines.html', 'js/lib/routes.mjs', 'index.html', 'data/homenet.json', 'data/ecosystem.json', 'revision.txt', '.nojekyll', 'js/lib/model.mjs', 'js/client/app.mjs', 'vendor/echarts.mjs', 'vendor/mermaid.mjs', 'css/site.css']) {
      expect(existsSync(join(out, f)), f).toBe(true);
    }
    expect(readFileSync(join(out, 'css/site.css'), 'utf8')).toContain('.viz-max');
  });

  it('can skip the assets', async () => {
    const out = join(mkdtempSync(join(tmpdir(), 'build-')), 'dist');
    const r = await b.build({ out, env: { SITE_COMMIT: 'abc' }, assets: false });
    expect(r.commit).toBe('abc');
    expect(existsSync(join(out, 'vendor'))).toBe(false);
    expect(readFileSync(join(out, 'revision.txt'), 'utf8')).toBe('abc\n');
  });
});
