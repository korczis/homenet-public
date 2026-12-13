import { afterEach, describe, expect, it, vi } from 'vitest';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import * as e from '../../scripts/ecosystem.mjs';

const relations = {
  schema: e.RELATIONS_SCHEMA,
  owner: 'o',
  center: 'home',
  nodes: [{ name: 'home', host: 'github', url: 'https://github.com/o/home-public', description: 'd', language: 'JavaScript' }],
  derive: { supervised_by: 'hub', marker: '.ai/manifest.yaml' },
  relations: [
    { from: 'home', to: 'hub', kind: 'supervised by', why: 'w' },
    { from: 'home', to: 'algo', kind: 'uses', why: 'w' },
  ],
};
const now = Date.parse('2026-12-13T00:00:00Z');
const gh = [
  { name: 'hub', private: false, fork: false, archived: false, html_url: 'https://github.com/o/hub', description: 'Hub', language: 'Rust', topics: ['x'], pushed_at: '2026-12-01T00:00:00Z', has_pages: true, default_branch: 'main' },
  { name: 'algo', private: false, fork: false, archived: false, html_url: 'https://github.com/o/algo', description: null, language: null, pushed_at: null, updated_at: '2026-11-01T00:00:00Z', has_pages: false, default_branch: 'main' },
  { name: 'o.github.io', private: false, fork: false, archived: false, html_url: 'https://github.com/o/o.github.io', has_pages: true, default_branch: 'main', pushed_at: '2026-12-01T00:00:00Z', language: 'JavaScript' },
  { name: 'old', private: false, fork: false, archived: false, html_url: 'https://github.com/o/old', has_pages: false, default_branch: 'main', pushed_at: '2020-01-01T00:00:00Z', language: 'Ruby' },
  { name: 'secret-box', private: false, fork: false, archived: false, html_url: 'https://github.com/o/secret-box', has_pages: false, default_branch: 'main', pushed_at: '2026-12-01T00:00:00Z' },
  { name: 'fork', private: false, fork: true, archived: false },
  { name: 'closed', private: true, fork: false, archived: false },
  { name: 'gone', private: false, fork: false, archived: true },
];
const gl = [
  { path: 'algo', visibility: 'public', web_url: 'https://gitlab.com/o/algo', description: 'mirror', topics: [], last_activity_at: '2026-12-01T00:00:00Z', default_branch: 'main' },
  { path: 'glonly', visibility: 'public', web_url: 'https://gitlab.com/o/glonly', last_activity_at: '2026-12-01T00:00:00Z', default_branch: 'master' },
  { path: 'nobranch', visibility: 'public', web_url: 'https://gitlab.com/o/nobranch', last_activity_at: '2026-12-01T00:00:00Z' },
  { path: 'internal', visibility: 'internal' },
  { path: 'forked', visibility: 'public', forked_from_project: { id: 1 } },
];
const supervisedFiles = new Set([
  'https://raw.githubusercontent.com/o/hub/main/.ai/manifest.yaml',
  'https://raw.githubusercontent.com/o/algo/main/.ai/manifest.yaml',
  'https://raw.githubusercontent.com/o/secret-box/main/.ai/manifest.yaml',
  'https://gitlab.com/o/glonly/-/raw/master/.ai/manifest.yaml',
]);

function fakeFetch({ ghPages = [gh], glPages = [gl], status = 200 } = {}) {
  const calls = [];
  const json = (body) => ({ ok: status === 200, status, json: async () => body, headers: { get: () => null } });
  const fn = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    const u = new URL(url);
    const page = Number(u.searchParams.get('page')) - 1;
    if (u.host === 'api.github.com') return json(ghPages[page] || []);
    if (u.pathname.startsWith('/api/v4/')) return json(glPages[page] || []);
    if (String(url) === 'https://gitlab.com/o/glonly/-/raw/master/.ai/manifest.yaml' && init.method === 'HEAD' && !fn.raised) {
      fn.raised = true;
      throw new Error('reset');
    }
    return { ok: supervisedFiles.has(String(url)), status: 200 };
  };
  fn.calls = calls;
  return fn;
}

afterEach(() => vi.restoreAllMocks());

describe('listing', () => {
  it('keeps public, active, non-fork GitHub repositories and names user sites', async () => {
    const f = fakeFetch();
    const list = await e.listGithub(f, 'o', 'tok');
    expect(list.map((r) => r.name)).toEqual(['hub', 'algo', 'o.github.io', 'old', 'secret-box']);
    expect(list[0].pages).toBe('https://o.github.io/hub/');
    expect(list[2].pages).toBe('https://o.github.io/');
    expect(list[1]).toMatchObject({ description: '', language: '', topics: [], pages: '' });
    expect(f.calls[0].init.headers.authorization).toBe('Bearer tok');
    const anon = fakeFetch();
    await e.listGithub(anon, 'o');
    expect(anon.calls[0].init.headers.authorization).toBeUndefined();
  });

  it('pages through full batches', async () => {
    const full = Array.from({ length: 100 }, (_, i) => ({ ...gh[0], name: `r${i}` }));
    const list = await e.listGithub(fakeFetch({ ghPages: [full, [gh[1]]] }), 'o');
    expect(list.length).toBe(101);
  });

  it('keeps public, non-fork GitLab projects', async () => {
    const list = await e.listGitlab(fakeFetch(), 'o');
    expect(list.map((r) => r.name)).toEqual(['algo', 'glonly', 'nobranch']);
    expect(list[1]).toMatchObject({ description: '', topics: [], host: 'gitlab' });
    expect(list[2].activeAt).toBe('2026-12-01T00:00:00Z');
    const bare = await e.listGitlab(fakeFetch({ glPages: [[{ path: 'z', visibility: 'public' }]] }), 'o');
    expect(bare[0].activeAt).toBe('');
  });

  it('raises on HTTP errors and retries rate limits', async () => {
    await expect(e.getJson(fakeFetch({ status: 500 }), 'https://api.github.com/x?page=1')).rejects.toThrow(/HTTP 500/);
    const sleep = vi.spyOn(e.pause, 'sleep').mockResolvedValue();
    let n = 0;
    const limited = async () => {
      n += 1;
      return n < 3 ? { status: 429, headers: { get: () => (n === 1 ? '2' : null) } } : { status: 200, ok: true };
    };
    expect((await e.request(limited, 'u')).status).toBe(200);
    expect(sleep.mock.calls.map((c) => c[0])).toEqual([2000, 2000]);
    sleep.mockRestore();
    await expect(e.pause.sleep(1)).resolves.toBeUndefined();
    vi.spyOn(e.pause, 'sleep').mockResolvedValue();
    const always = async () => ({ status: 429, headers: {} });
    expect((await e.request(always, 'u')).status).toBe(429);
  });
});

describe('supervision', () => {
  it('builds marker URLs per forge', () => {
    expect(e.markerUrl({ host: 'github', name: 'a', branch: 'main' }, 'o', 'm')).toBe('https://raw.githubusercontent.com/o/a/main/m');
    expect(e.markerUrl({ host: 'gitlab', name: 'a', branch: 'dev' }, 'o', 'm')).toBe('https://gitlab.com/o/a/-/raw/dev/m');
  });

  it('probes recently active repositories only, tolerating network errors', async () => {
    const f = fakeFetch();
    const repos = [...await e.listGithub(f, 'o'), ...await e.listGitlab(f, 'o')];
    const set = await e.supervised(f, repos, 'o', '.ai/manifest.yaml', { now });
    expect([...set].sort()).toEqual(['algo', 'hub', 'secret-box']);
    expect(f.calls.some((c) => c.url.includes('/old/'))).toBe(false);
    const again = await e.supervised(f, repos, 'o', '.ai/manifest.yaml');
    expect(again.has('glonly')).toBe(true);
  });
});

describe('snapshot', () => {
  async function snapshot(rel = relations) {
    const f = fakeFetch();
    const github = await e.listGithub(f, 'o');
    const gitlab = await e.listGitlab(f, 'o');
    const supervisedSet = new Set(['hub', 'algo', 'secret-box', 'glonly']);
    return e.buildEcosystem({ relations: rel, github, gitlab, supervisedSet });
  }

  it('merges listings and derives supervision', async () => {
    const eco = await snapshot();
    expect(eco.repos.map((r) => r.name)).toEqual(['algo', 'glonly', 'home', 'hub', 'secret-box']);
    expect(eco.repos.find((r) => r.name === 'algo').mirrors).toEqual(['https://gitlab.com/o/algo']);
    expect(eco.repos.every((r) => r.public && !('branch' in r) && !('activeAt' in r))).toBe(true);
    expect(eco.repos.find((r) => r.name === 'home').supervised).toBe(true);
    expect(eco.relations.filter((r) => r.derived).map((r) => r.from)).toEqual(['algo', 'glonly', 'secret-box']);
    expect(eco.totals).toMatchObject({ github: 5, gitlab: 3, supervised: 4 });
    expect(eco.totals.languages[0]).toEqual({ language: 'JavaScript', repos: 1 });
    expect(e.checkEcosystem(eco, relations)).toEqual([]);
  });

  it('skips an edge the relations already state', async () => {
    const rel = { ...relations, relations: [...relations.relations, { from: 'algo', to: 'hub', kind: 'supervised by', why: 'w' }] };
    const eco = await snapshot(rel);
    expect(eco.relations.filter((r) => r.from === 'algo' && r.to === 'hub').length).toBe(1);
  });

  it('refuses a relation to a repository that is not public', async () => {
    const rel = { ...relations, relations: [{ from: 'home', to: 'closed', kind: 'uses', why: 'w' }] };
    await expect(snapshot(rel)).rejects.toThrow(/not a public, active repository/);
    await expect(snapshot({ ...relations, schema: 'x' })).rejects.toThrow(/expected/);
  });

  it('reports every kind of problem in a snapshot', async () => {
    const eco = await snapshot();
    expect(e.checkEcosystem({ schema: 'bad' }, relations)[0]).toMatch(/expected schema/);
    const broken = {
      ...eco,
      repos: [...eco.repos.filter((r) => r.name !== 'home'), { name: 'secret-box', url: 'http://x', public: false }],
      relations: [...eco.relations, { from: 'zz', to: 'hub', kind: 'k' }],
    };
    const problems = e.checkEcosystem(broken, { ...relations, relations: [...relations.relations, { from: 'secret-box', to: 'hub', kind: 'k' }, { from: 'algo', to: 'glonly', kind: 'k2' }] });
    expect(problems).toEqual(expect.arrayContaining([
      'the centre is missing',
      'a repository is not marked public',
      'a repository URL is not a public forge URL',
      'a relation points outside the snapshot',
      'relation algo -> glonly is not in the snapshot; run the refresh',
    ]));
  });
});

describe('main', () => {
  function dir() {
    const d = mkdtempSync(join(tmpdir(), 'eco-'));
    writeFileSync(join(d, 'relations.json'), JSON.stringify(relations));
    return d;
  }

  it('refreshes, then checks the snapshot', async () => {
    const d = dir();
    const log = [];
    const io = { fetchImpl: fakeFetch(), dir: d, env: { GH_TOKEN: 't' }, log: (m) => log.push(m), err: (m) => log.push(m) };
    expect(await e.main([], io)).toBe(0);
    expect(log[0]).toMatch(/4 repositories, \d+ relations from \d+ public active repositories/);
    expect(await e.main(['--check'], io)).toBe(0);
    const eco = JSON.parse(readFileSync(join(d, 'ecosystem.json'), 'utf8'));
    writeFileSync(join(d, 'ecosystem.json'), JSON.stringify({ ...eco, relations: [] }));
    expect(await e.main(['--check'], io)).toBe(1);
    expect(log.join('\n')).toMatch(/is not in the snapshot/);
  });

  it('uses GITHUB_TOKEN when present', async () => {
    const d = dir();
    const f = fakeFetch();
    await e.main([], { fetchImpl: f, dir: d, env: { GITHUB_TOKEN: 'g' }, log: () => {} });
    expect(f.calls[0].init.headers.authorization).toBe('Bearer g');
  });

  it('checks the committed public snapshot', async () => {
    const d = mkdtempSync(join(tmpdir(), 'eco-real-'));
    for (const f of ['relations.json', 'ecosystem.json']) cpSync(new URL(`../../../public/${f}`, import.meta.url), join(d, f));
    expect(await e.main(['--check'], { dir: d, log: () => {} })).toBe(0);
  });
});
