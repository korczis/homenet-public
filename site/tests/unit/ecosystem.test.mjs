// scripts/ecosystem.mjs: the forge listings, the workspace scan over a fixture tree of real git
// repositories, the snapshot and its offline check. The scan's tests are the evidence of rule
// project.ecosystem-derived: public repositories are found, a private one is only counted, and a
// client folder, a worktree parent, an ignored folder and another owner's clone never appear.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import * as e from '../../scripts/ecosystem.mjs';

const relations = {
  schema: e.RELATIONS_SCHEMA,
  owner: 'o',
  center: 'home',
  nodes: [{ name: 'home', host: 'github', repo: 'home-public', url: 'https://github.com/o/home-public', description: 'd', language: 'JavaScript' }],
  derive: { supervised_by: 'hub', marker: '.ai/manifest.yaml' },
  relations: [
    { from: 'home', to: 'hub', kind: 'supervised by', why: 'w' },
    { from: 'home', to: 'algo', kind: 'uses', why: 'w' },
  ],
};
const gh = [
  { name: 'hub', private: false, fork: false, archived: false, html_url: 'https://github.com/o/hub', description: 'Hub', language: 'Rust', topics: ['x'], has_pages: true },
  { name: 'algo', private: false, fork: false, archived: false, html_url: 'https://github.com/o/algo', description: null, language: null, has_pages: false },
  { name: 'o.github.io', private: false, fork: false, archived: false, html_url: 'https://github.com/o/o.github.io', has_pages: true, language: 'JavaScript' },
  { name: 'pub-a', private: false, fork: false, archived: false, html_url: 'https://github.com/o/pub-a', has_pages: false, language: 'Ruby' },
  { name: 'fork', private: false, fork: true, archived: false },
  { name: 'closed', private: true, fork: false, archived: false },
  { name: 'gone', private: false, fork: false, archived: true },
];
const gl = [
  { path: 'algo', visibility: 'public', web_url: 'https://gitlab.com/o/algo', description: 'mirror', topics: [] },
  { path: 'pub-b', visibility: 'public', web_url: 'https://gitlab.com/o/pub-b' },
  { path: 'internal', visibility: 'internal' },
  { path: 'forked', visibility: 'public', forked_from_project: { id: 1 } },
];

function fakeFetch({ ghPages = [gh], glPages = [gl], status = 200 } = {}) {
  const calls = [];
  const json = (body) => ({ ok: status === 200, status, json: async () => body, headers: { get: () => null } });
  const fn = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    const u = new URL(url);
    const page = Number(u.searchParams.get('page')) - 1;
    return json((u.host === 'api.github.com' ? ghPages : glPages)[page] || []);
  };
  fn.calls = calls;
  return fn;
}

afterEach(() => vi.restoreAllMocks());

describe('listing', () => {
  it('keeps public, non-fork, unarchived GitHub repositories and names user sites', async () => {
    const f = fakeFetch();
    const list = await e.listGithub(f, 'o', 'tok');
    expect(list.map((r) => r.name)).toEqual(['hub', 'algo', 'o.github.io', 'pub-a']);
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
    expect(list.map((r) => r.name)).toEqual(['algo', 'pub-b']);
    expect(list[1]).toMatchObject({ description: '', topics: [], host: 'gitlab', pages: '' });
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

// ---------- a workspace of real git repositories ----------

const sh = (cwd, ...args) => execFileSync('git', [
  '-c', 'user.email=t@example.org', '-c', 'user.name=t', '-c', 'init.defaultBranch=main', '-c', 'commit.gpgsign=false', ...args,
], { cwd, stdio: 'pipe' });

function repo(root, name, origin, files = {}) {
  const dir = join(root, name);
  mkdirSync(dir, { recursive: true });
  sh(dir, 'init', '-q');
  if (origin) sh(dir, 'remote', 'add', 'origin', origin);
  for (const [path, text] of Object.entries({ 'README.md': `# ${name}\n`, ...files })) {
    mkdirSync(join(dir, path, '..'), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  sh(dir, 'add', '-A');
  sh(dir, 'commit', '-q', '-m', 'init');
  return dir;
}

// Public: pub-a, pub-b, hub, home-public (the centre's public repository). Private: secret-box.
// Never scanned: a client folder (no repository of its own, inside the workspace repository),
// a worktree parent, an ignored folder, another owner's clone, a repository without origin, a
// symlink to a repository already seen, a broken symlink, a file and a hidden folder.
function workspace() {
  const root = mkdtempSync(join(tmpdir(), 'workspace-'));
  repo(root, '.', null, { justfile: 'default:\n' });
  const a = repo(root, 'pub-a', 'https://github.com/o/pub-a.git', {
    '.ai/manifest.yaml': 'schema: x\n',
    'README.md': 'See https://gitlab.com/o/pub-b and https://github.com/o/pub-a and https://o.github.io/home-public/.\n',
    'docs/z.md': 'https://github.com/o/hub\n',
    'package.json': '{ "dependencies": { "@o/hub": "1" } }\n',
    'logo.bin': Buffer.from([0, 1, 2, 0, ...Buffer.from('github.com/o/hub')]),
  });
  sh(a, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
  sh(a, 'symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main');
  repo(root, 'pub-b', 'git@gitlab.com:o/pub-b.git', {
    'Cargo.toml': '[dependencies]\nx = { git = "https://github.com/o/pub-a.git" }\n',
    'notes.md': 'github.com/o/secret-box github.com/o/unknown.\n',
  });
  repo(root, 'hub', 'ssh://git@github.com/o/hub.git', { '.ai/manifest.yaml': 'schema: x\n' });
  repo(root, 'home-public', 'https://github.com/O/home-public', {});
  repo(root, 'secret-box', 'git@github.com:o/secret-box.git', { '.ai/manifest.yaml': 'schema: x\n' });
  mkdirSync(join(root, 'client'));
  writeFileSync(join(root, 'client/notes.md'), 'client work\n');
  repo(join(root, 'client'), 'inner', 'git@github.com:o/client-inner.git');
  repo(root, 'pub-a-wt', 'git@github.com:o/wt-leak.git');
  repo(root, 'ignored-one', 'git@github.com:o/ignored-one.git');
  repo(root, 'theirs', 'https://github.com/someone/theirs.git');
  repo(root, 'no-origin', null);
  symlinkSync(join(root, 'pub-a'), join(root, 'pub-a-link'));
  symlinkSync(join(root, 'nowhere'), join(root, 'broken'));
  writeFileSync(join(root, 'file.txt'), 'x');
  mkdirSync(join(root, '.hidden'));
  return root;
}
const NEVER = ['secret-box', 'client', 'inner', 'wt-leak', 'pub-a-wt', 'ignored-one', 'theirs', 'no-origin'];
const isPublic = async (url) => !url.includes('secret');

describe('forge of an origin', () => {
  it('reads https, scp-like and ssh origins of the owner only', () => {
    expect(e.forgeOf('git@github.com:o/x.git', 'o')).toEqual({ host: 'github', name: 'x', url: 'https://github.com/o/x' });
    expect(e.forgeOf('https://gitlab.com/O/y/', 'o')).toEqual({ host: 'gitlab', name: 'y', url: 'https://gitlab.com/o/y' });
    expect(e.forgeOf('ssh://git@github.com/o/z.git', 'o').name).toBe('z');
    expect(e.forgeOf('https://github.com/p/x.git', 'o')).toBe(null);
    expect(e.forgeOf('https://example.org/o/x.git', 'o')).toBe(null);
    expect(e.forgeOf('https://gitlab.com/o/group/x.git', 'o')).toBe(null);
  });
});

describe('anonymous ls-remote', () => {
  it('is public when an anonymous ls-remote answers, private when the forge asks who it is', async () => {
    const exec = vi.spyOn(e.run, 'exec').mockResolvedValueOnce('abc\trefs/heads/main\n');
    expect(await e.anonymousLsRemote('https://github.com/o/x')).toBe(true);
    const [cmd, args, opts] = exec.mock.calls[0];
    expect(cmd).toBe('git');
    expect(args).toEqual(expect.arrayContaining(['credential.helper=', 'ls-remote', 'https://github.com/o/x.git']));
    expect(opts.env).toMatchObject({ GIT_TERMINAL_PROMPT: '0', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' });
    exec.mockRejectedValueOnce(Object.assign(new Error('x'), { stderr: "fatal: could not read Username for 'https://github.com': terminal prompts disabled\n" }));
    expect(await e.anonymousLsRemote('https://github.com/o/y')).toBe(false);
  });

  it('refuses to guess when the forge cannot be reached', async () => {
    const exec = vi.spyOn(e.run, 'exec');
    exec.mockRejectedValueOnce(Object.assign(new Error('x'), { stderr: 'fatal: unable to access: Could not resolve host\n' }));
    await expect(e.anonymousLsRemote('https://github.com/o/x')).rejects.toThrow(/cannot tell whether .* Could not resolve host/);
    exec.mockRejectedValueOnce(new Error('spawn git ENOENT'));
    await expect(e.anonymousLsRemote('https://github.com/o/x')).rejects.toThrow(/ENOENT/);
  });
});

describe('workspace scan (rule project.ecosystem-derived)', () => {
  const root = workspace();

  it('finds the owner\'s repositories of their own, one per origin, and nothing else', async () => {
    const found = await e.candidates(root, 'o', ['ignored-one']);
    expect(found.map((c) => c.name)).toEqual(['home-public', 'hub', 'pub-a', 'pub-b', 'secret-box']);
  });

  it('reads the evidence of the served branch', async () => {
    expect(await e.servedRef(join(root, 'pub-b'))).toBe('HEAD');
    const ref = await e.servedRef(join(root, 'pub-a'));
    expect(ref).toMatch(/^[0-9a-f]{40}$/);
    const m = await e.mentions(join(root, 'pub-a'), ref, 'o');
    expect(m).toEqual(expect.arrayContaining([
      { target: 'pub-b', file: 'README.md', manifest: false },
      { target: 'home-public', file: 'README.md', manifest: false },
      { target: 'hub', file: 'package.json', manifest: true },
      { target: 'hub', file: 'docs/z.md', manifest: false },
    ]));
    expect(m.some((x) => x.file === 'logo.bin')).toBe(false);
    expect(await e.mentions(join(root, 'hub'), 'HEAD', 'o')).toEqual([]);
    await expect(e.mentions(join(root, 'hub'), 'no-such-ref', 'o')).rejects.toThrow();
  });

  it('names the public ones, counts the private ones and never names anything else', async () => {
    const scan = await e.scanWorkspace(root, { owner: 'o', ignore: ['ignored-one'], isPublic, now: Date.parse('2026-12-14T10:00:00Z') });
    expect(scan.at).toBe('2026-12-14');
    expect(scan.private).toBe(1);
    expect(scan.repos.map((r) => [r.name, r.supervised])).toEqual([['home-public', false], ['hub', true], ['pub-a', true], ['pub-b', false]]);
    const eco = e.buildEcosystem({ relations, github: await e.listGithub(fakeFetch(), 'o'), gitlab: await e.listGitlab(fakeFetch(), 'o'), scan });
    const text = JSON.stringify(eco);
    for (const word of NEVER) expect(text, word).not.toContain(word);
    expect(eco.scan).toEqual({ at: '2026-12-14', public: 4, private: 1 });
    expect(eco.repos.map((r) => [r.name, r.local])).toEqual([['algo', false], ['home', true], ['hub', true], ['pub-a', true], ['pub-b', true]]);
    const derived = eco.relations.filter((r) => r.derived).map((r) => `${r.from} ${r.kind} ${r.to}: ${r.why}`);
    expect(derived).toEqual([
      'pub-a supervised by hub: .ai/manifest.yaml in the repository',
      'pub-a uses hub: a dependency in package.json',
      'pub-a links to pub-b: named in README.md',
      'pub-a links to home: named in README.md',
      'pub-b uses pub-a: a dependency in Cargo.toml',
    ]);
    expect(e.checkEcosystem(eco, relations)).toEqual([]);
  });
});

describe('snapshot', () => {
  const scan = {
    at: '2026-12-14',
    private: 2,
    repos: [
      { name: 'hub', host: 'github', url: 'https://github.com/o/hub', supervised: true, mentions: [] },
      { name: 'pub-b', host: 'gitlab', url: 'https://gitlab.com/o/pub-b', supervised: true, mentions: [
        { target: 'hub', file: 'a.md', manifest: false },
        { target: 'hub', file: 'b/mix.exs', manifest: true },
        { target: 'hub', file: 'c.md', manifest: false },
        { target: 'pub-b', file: 'a.md', manifest: false },
        { target: 'nowhere', file: 'a.md', manifest: false },
      ] },
      { name: 'unlisted', host: 'github', url: 'https://github.com/o/unlisted', supervised: true, mentions: [] },
    ],
  };
  const build = async (rel = relations, s = scan) => e.buildEcosystem({
    relations: rel, github: await e.listGithub(fakeFetch(), 'o'), gitlab: await e.listGitlab(fakeFetch(), 'o'), scan: s,
  });

  it('merges listings, keeps a scanned repository only when the forge lists it, and derives relations', async () => {
    const eco = await build();
    expect(eco.repos.map((r) => r.name)).toEqual(['algo', 'home', 'hub', 'pub-b']);
    expect(eco.repos.find((r) => r.name === 'algo').mirrors).toEqual(['https://gitlab.com/o/algo']);
    expect(eco.repos.find((r) => r.name === 'home')).toMatchObject({ supervised: true, local: false, pages: '' });
    expect(eco.relations.filter((r) => r.derived).map((r) => [r.from, r.kind, r.to, r.why])).toEqual([
      ['pub-b', 'supervised by', 'hub', '.ai/manifest.yaml in the repository'], ['pub-b', 'uses', 'hub', 'a dependency in b/mix.exs'],
    ]);
    expect(eco.totals).toMatchObject({ github: 4, gitlab: 2, supervised: 3, public_active: 5 });
    expect(eco.totals.languages[0]).toEqual({ language: 'JavaScript', repos: 1 });
    expect(e.checkEcosystem(eco, relations)).toEqual([]);
  });

  it('keeps one edge per pair and kind, and skips supervision when the hub is not in the graph', async () => {
    const rel = { ...relations, relations: [{ from: 'pub-b', to: 'hub', kind: 'uses', why: 'reviewed' }] };
    const eco = await build(rel);
    expect(eco.relations.filter((r) => r.from === 'pub-b' && r.kind === 'uses')).toEqual([{ from: 'pub-b', to: 'hub', kind: 'uses', why: 'reviewed', derived: false }]);
    const alone = await build({ ...relations, relations: [] }, { ...scan, repos: [scan.repos[1]] });
    expect(alone.relations).toEqual([]);
  });

  it('refreshes from the committed snapshot without the workspace', async () => {
    const eco = await build();
    expect(await build(relations, e.scanOf(eco))).toEqual(eco);
    const local = await build({ ...relations, relations: [] }, { ...scan, repos: [{ ...scan.repos[0], name: 'home-public', supervised: false }, scan.repos[0]] });
    expect(local.repos.find((r) => r.name === 'home')).toMatchObject({ local: true, supervised: true });
    expect(await build({ ...relations, relations: [] }, e.scanOf(local))).toEqual(local);
  });

  it('refuses a relation to a repository that is not public', async () => {
    await expect(build({ ...relations, relations: [{ from: 'home', to: 'closed', kind: 'uses', why: 'w' }] })).rejects.toThrow(/not a public, active repository/);
    await expect(build({ ...relations, schema: 'x' })).rejects.toThrow(/expected/);
  });

  it('reports every kind of problem in a snapshot', async () => {
    const eco = await build();
    expect(e.checkEcosystem({ schema: 'bad' }, relations)[0]).toMatch(/expected schema/);
    const broken = {
      ...eco,
      scan: { at: 'today', public: 1 },
      repos: [...eco.repos.filter((r) => r.name !== 'home'), { name: 'stray', url: 'http://x', public: false }],
      relations: [...eco.relations, { from: 'zz', to: 'hub', kind: 'k' }, { from: 'hub', to: 'algo', kind: 'guessed', derived: true }],
    };
    const problems = e.checkEcosystem(broken, { ...relations, relations: [...relations.relations, { from: 'algo', to: 'pub-b', kind: 'k2' }] });
    expect(problems).toEqual(expect.arrayContaining([
      'the centre is missing',
      'the snapshot does not record its workspace scan (a date and two counts)',
      'a repository is not marked public',
      'a repository URL is not a public forge URL',
      'stray is neither found by the scan nor named by a reviewed relation',
      'a relation points outside the snapshot',
      'a derived relation has the unknown kind guessed',
      'relation algo -> pub-b is not in the snapshot; run the refresh',
    ]));
    expect(e.checkEcosystem({ ...eco, scan: undefined }, relations)).toEqual(['the snapshot does not record its workspace scan (a date and two counts)']);
  });
});

describe('main', () => {
  function dir() {
    const d = mkdtempSync(join(tmpdir(), 'eco-'));
    writeFileSync(join(d, 'relations.json'), JSON.stringify(relations));
    return d;
  }

  it('scans, refreshes without the workspace, then checks the snapshot', async () => {
    const d = dir();
    const log = [];
    const io = {
      fetchImpl: fakeFetch(), dir: d, env: { GH_TOKEN: 't', ECOSYSTEM_IGNORE: 'ignored-one:' }, log: (m) => log.push(m),
      err: (m) => log.push(m), isPublic, now: Date.parse('2026-12-14T00:00:00Z'),
    };
    expect(await e.main(['--scan', workspace()], io)).toBe(0);
    expect(log[0]).toMatch(/5 repositories \(4 found in the workspace, 1 private left unnamed\), \d+ relations, from 5 public active repositories/);
    const scanned = readFileSync(join(d, 'ecosystem.json'), 'utf8');
    for (const word of NEVER) expect(scanned).not.toContain(word);
    expect(await e.main([], io)).toBe(0);
    expect(readFileSync(join(d, 'ecosystem.json'), 'utf8')).toBe(scanned);
    expect(await e.main(['--check'], io)).toBe(0);
    writeFileSync(join(d, 'ecosystem.json'), JSON.stringify({ ...JSON.parse(scanned), relations: [] }));
    expect(await e.main(['--check'], io)).toBe(1);
    expect(log.join('\n')).toMatch(/is not in the snapshot/);
  });

  it('honours --ignore and GITHUB_TOKEN', async () => {
    const d = dir();
    const f = fakeFetch();
    await e.main(['--scan', workspace(), '--ignore', 'ignored-one', '--ignore'], { fetchImpl: f, dir: d, env: { GITHUB_TOKEN: 'g' }, log: () => {}, isPublic });
    expect(f.calls[0].init.headers.authorization).toBe('Bearer g');
    expect(readFileSync(join(d, 'ecosystem.json'), 'utf8')).not.toContain('ignored-one');
  });

  it('refuses a refresh without a snapshot or a workspace', async () => {
    const err = [];
    expect(await e.main([], { dir: dir(), err: (m) => err.push(m), log: () => {} })).toBe(2);
    expect(err[0]).toMatch(/run with --scan DIR/);
  });

  it('checks the committed public snapshot', async () => {
    const d = mkdtempSync(join(tmpdir(), 'eco-real-'));
    for (const f of ['relations.json', 'ecosystem.json']) cpSync(new URL(`../../../public/${f}`, import.meta.url), join(d, f));
    expect(await e.main(['--check'], { dir: d, log: () => {} })).toBe(0);
  });
});
