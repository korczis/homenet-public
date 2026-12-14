// The site's registry (story pages, groups, route table, canonical addresses, the sidebar's
// current item), the search ranking and where the build reads its data and commit.
import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import * as st from '../../src/lib/site.mjs';
import { rank } from '../../src/lib/search.mjs';
import { commitOf, readData, rootOf } from '../../src/lib/source.mjs';
import { KINDS, entities, searchIndex } from '../../src/lib/routes.mjs';

const { data, eco } = readData();
const index = entities(data, eco);

describe('site registry', () => {
  it('lists every story page once, grouped', () => {
    expect(new Set(st.PAGES.map((p) => p.id)).size).toBe(st.PAGES.length);
    expect(st.GROUPS.flatMap((g) => g.pages).sort()).toEqual(st.PAGES.map((p) => p.id).sort());
    expect(st.pageById('dns').file).toBe('dns.html');
    expect(st.INSTALL).toContain(`${st.PAGES_URL}install.sh`);
  });

  it('counts roles as a reader says them', () => {
    expect(st.plural(1, 'machine')).toBe('1 machine');
    expect(st.plural(2, 'box', 'boxes')).toBe('2 boxes');
    expect(st.roleText('nas', 2)).toBe('2 NASes');
    expect(st.roleText('server', 1)).toBe('1 server');
    expect(st.roles(data)).toMatch(/server/);
  });

  it('maps every route to one flat file and one slug', () => {
    const routes = st.routeTable(index);
    expect(routes.length).toBe(st.PAGES.length + KINDS.length + index.size);
    expect(routes.filter((r) => r.file === 'documents.html')).toEqual([{ type: 'catalogue', kind: 'doc', file: 'documents.html', slug: 'documents' }]);
    expect(new Set(routes.map((r) => r.file)).size).toBe(routes.length);
    expect(routes[0]).toEqual({ type: 'page', id: 'overview', file: 'index.html', slug: '' });
    expect(routes.find((r) => r.file === 'host-core.html')).toMatchObject({ type: 'entity', key: 'host:core', slug: 'host-core' });
  });

  it('marks the current page, catalogue and machine from the address', () => {
    const nav = { pages: st.PAGES, kinds: KINDS, hosts: [{ id: 'core', file: 'host-core.html' }] };
    expect(st.activeOf('/homenet-public/', nav)).toEqual({ page: 'overview', kind: null, host: null, catalogue: false });
    expect(st.activeOf('/homenet-public/dns.html', nav).page).toBe('dns');
    expect(st.activeOf('/homenet-public/dns', nav).page).toBe('dns');
    expect(st.activeOf('/homenet-public/machines.html', nav)).toEqual({ page: null, kind: 'host', host: null, catalogue: true });
    expect(st.activeOf('/homenet-public/host-core', nav)).toEqual({ page: null, kind: 'host', host: 'core', catalogue: false });
    expect(st.activeOf('/homenet-public/nothing.html', nav)).toEqual({ page: null, kind: null, host: null, catalogue: false });
  });
});

describe('search ranking', () => {
  const items = searchIndex(index, st.PAGES);
  it('ranks an exact title first and needs every word', () => {
    expect(rank(items, '')).toEqual([]);
    expect(rank(items, 'core')[0].t).toBe('core');
    expect(rank(items, 'zzzz-nothing')).toEqual([]);
    expect(rank(items, 'a', 3)).toHaveLength(3);
    const items2 = ['b x', 'a x', 'x y', 'x', 'yx'].map((t) => ({ t, k: '', x: '' }));
    const r = rank([...items2, { t: 'zz', k: 'x', x: '' }], 'x');
    expect(r.map((i) => i.t)).toEqual(['x', 'x y', 'a x', 'b x', 'yx', 'zz']);
  });
});

describe('source', () => {
  it('reads the commit from the environment, git, or gives up', () => {
    expect(commitOf({ SITE_COMMIT: 's', GITHUB_SHA: 'g' })).toBe('s');
    expect(commitOf({ GITHUB_SHA: 'g' })).toBe('g');
    const repo = mkdtempSync(join(tmpdir(), 'git-'));
    const git = (...a) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', ...a]);
    git('init', '-q');
    git('commit', '-q', '--allow-empty', '-m', 'c');
    expect(commitOf({}, repo)).toBe(git('rev-parse', 'HEAD').toString().trim());
    expect(commitOf({}, '/nonexistent-dir')).toBe('unknown');
    expect(typeof commitOf()).toBe('string');
  });

  it('reads the data from the repository root above site/', () => {
    expect(rootOf('/a/site')).toBe('/a');
    expect(rootOf()).toMatch(/[^/]$/);
    expect(readData().data.schema).toBe(data.schema);
  });
});
