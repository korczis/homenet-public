#!/usr/bin/env node
// Derive public/ecosystem.json: homenet among the owner's related public repositories, found by
// scanning the workspace on the owner's Mac (rule project.ecosystem-derived).
//
//   node scripts/ecosystem.mjs --scan DIR [--ignore NAME]...   scan DIR/* (the owner's Mac only)
//   node scripts/ecosystem.mjs                                 refresh the snapshot's forge facts
//   node scripts/ecosystem.mjs --check                         validate the committed snapshot offline
//
// The scan looks at the direct subfolders of DIR. It skips every `*-wt` worktree parent, every
// folder named with --ignore (or in ECOSYSTEM_IGNORE, colon-separated), every folder that is not
// a git repository of its own (a folder inside another repository), and every repository whose
// origin is not a GitHub or GitLab repository of the owner. A repository is public only when an
// anonymous `git ls-remote` of its origin succeeds (no credential helper, no global config, no
// prompt) and the forge's public listing names it too (forks and archives left out). A private
// repository is never named: the snapshot holds only how many there are.
//
// Relations come from evidence in the public repositories themselves (their served branch):
// 'supervised by' when .ai/manifest.yaml is tracked; 'uses' when a dependency manifest names
// another public repository; 'links to' when any other tracked file names its public address;
// plus the reviewed relations of public/relations.json. Without --scan (the daily refresh in the
// public repository's CI), the scanned set and the derived relations are kept from the committed
// snapshot and only the forge facts (descriptions, languages, totals) are refreshed.
import { execFile } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ECOSYSTEM_SCHEMA, ecosystemGraph } from '../src/lib/model.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
export const PUBLIC = resolve(HERE, '../../public');
export const RELATIONS_SCHEMA = 'homenet.relations/v1';
// The relation kinds the scan derives, from the strongest evidence to the weakest.
export const DERIVED_KINDS = ['supervised by', 'uses', 'links to'];
// Files whose mention of a repository is a dependency on it.
export const MANIFESTS = new Set([
  'package.json', 'Cargo.toml', 'mix.exs', 'go.mod', 'Gemfile', 'pyproject.toml', 'requirements.txt',
  'flake.nix', '.gitmodules', 'Brewfile',
]);

export const pause = { sleep: (ms) => new Promise((ok) => setTimeout(ok, ms)) };

// A request that waits and retries when the forge rate-limits it (HTTP 429), at most 6 times.
export async function request(fetchImpl, url, init = {}) {
  let res = await fetchImpl(url, init);
  for (let attempt = 0; res.status === 429 && attempt < 5; attempt += 1) {
    const after = Number(res.headers?.get?.('retry-after')) || 2 ** attempt;
    await pause.sleep(Math.min(after, 60) * 1000);
    res = await fetchImpl(url, init);
  }
  return res;
}

export async function getJson(fetchImpl, url, headers = {}) {
  const res = await request(fetchImpl, url, { headers: { accept: 'application/json', ...headers } });
  if (!res.ok) throw new Error(`GET ${url}: HTTP ${res.status}`);
  return res.json();
}

export async function paged(fetchImpl, urlFor, headers) {
  const all = [];
  for (let page = 1; page <= 20; page += 1) {
    const batch = await getJson(fetchImpl, urlFor(page), headers);
    all.push(...batch);
    if (batch.length < 100) break;
  }
  return all;
}

export async function listGithub(fetchImpl, owner, token) {
  const headers = token ? { authorization: `Bearer ${token}` } : {};
  const repos = await paged(fetchImpl,
    (p) => `https://api.github.com/users/${owner}/repos?type=owner&per_page=100&page=${p}`, headers);
  return repos.filter((r) => r.private === false && !r.fork && !r.archived).map((r) => ({
    name: r.name,
    host: 'github',
    url: r.html_url,
    description: r.description || '',
    language: r.language || '',
    topics: r.topics || [],
    pages: r.has_pages ? `https://${owner}.github.io/${r.name === `${owner}.github.io` ? '' : `${r.name}/`}` : '',
  }));
}

export async function listGitlab(fetchImpl, owner) {
  const projects = await paged(fetchImpl,
    (p) => `https://gitlab.com/api/v4/users/${owner}/projects?visibility=public&per_page=100&page=${p}`);
  return projects.filter((p) => p.visibility === 'public' && !p.forked_from_project && !p.archived)
    .map((p) => ({
      name: p.path,
      host: 'gitlab',
      url: p.web_url,
      description: p.description || '',
      language: '',
      topics: p.topics || [],
      pages: '',
    }));
}

// ---------- the workspace scan (the owner's Mac only) ----------

export const run = {
  exec: (cmd, args, opts) => new Promise((ok, fail) => {
    execFile(cmd, args, { maxBuffer: 512 * 1024 * 1024, ...opts }, (error, stdout, stderr) => {
      if (error) fail(Object.assign(error, { stderr: String(stderr) }));
      else ok(String(stdout));
    });
  }),
};

export const git = (dir, args) => run.exec('git', ['-C', dir, ...args]);

// The forge repository an origin URL names, when it is the owner's on GitHub or GitLab.
export function forgeOf(origin, owner) {
  const m = /^(?:https:\/\/|ssh:\/\/)?(?:git@)?(github\.com|gitlab\.com)[:/]([^/]+)\/([^/]+?)(?:\.git)?\/?$/i.exec(origin.trim());
  if (!m || m[2].toLowerCase() !== owner.toLowerCase()) return null;
  const host = m[1].toLowerCase().split('.')[0];
  return { host, name: m[3], url: `https://${host}.com/${owner}/${m[3]}` };
}

// Whether a repository answers an anonymous clone: no credential helper, no global or system
// config (an insteadOf rule could turn https into ssh with the owner's key), no prompt.
const DENIED = /could not read Username|Authentication failed|terminal prompts disabled|not found|returned error: 40[0-9]|Access denied/i;
export async function anonymousLsRemote(url) {
  try {
    await run.exec('git', ['-c', 'credential.helper=', '-c', 'core.askPass=', 'ls-remote', '--heads', `${url}.git`], {
      cwd: tmpdir(),
      timeout: 60_000,
      env: {
        PATH: process.env.PATH, HOME: tmpdir(), GIT_TERMINAL_PROMPT: '0', GIT_ASKPASS: '', SSH_ASKPASS: '',
        GCM_INTERACTIVE: 'never', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1',
      },
    });
    return true;
  } catch (e) {
    if (DENIED.test(e.stderr || '')) return false;
    throw new Error(`cannot tell whether ${url} is public: ${(e.stderr || e.message).trim().split('\n').pop()}`);
  }
}

// The repositories a folder of repositories holds: one per origin, the owner's only.
export async function candidates(root, owner, ignore = []) {
  const seen = new Set();
  const out = [];
  for (const name of readdirSync(root).sort()) {
    if (name.startsWith('.') || /-wt$/.test(name) || ignore.includes(name)) continue;
    const path = join(root, name);
    let origin;
    try {
      if (!statSync(path).isDirectory()) continue;
      const top = (await git(path, ['rev-parse', '--show-toplevel'])).trim();
      if (realpathSync(top) !== realpathSync(path)) continue;
      origin = (await git(path, ['remote', 'get-url', 'origin'])).trim();
    } catch {
      continue;
    }
    const f = forgeOf(origin, owner);
    if (!f || seen.has(f.url.toLowerCase())) continue;
    seen.add(f.url.toLowerCase());
    out.push({ ...f, path });
  }
  return out;
}

// The branch the forge serves: origin's HEAD when the clone knows it, else the local HEAD.
export async function servedRef(path) {
  try {
    return (await git(path, ['rev-parse', '--verify', '-q', 'refs/remotes/origin/HEAD'])).trim();
  } catch {
    return 'HEAD';
  }
}

// Every mention of one of the owner's repositories in the tracked text files of a ref.
export async function mentions(path, ref, owner) {
  const o = owner.replace(/[.]/g, '\\.');
  const re = `(github\\.com|gitlab\\.com)[:/]${o}/[A-Za-z0-9._-]+|${o}\\.github\\.io/[A-Za-z0-9._-]+|@${o}/[A-Za-z0-9._-]+|github: *"${o}/[A-Za-z0-9._-]+`;
  let text = '';
  try {
    text = await git(path, ['grep', '-I', '-i', '-o', '-z', '-E', '-e', re, ref, '--']);
  } catch (e) {
    if (e.code !== 1) throw e;
  }
  return text.split('\n').filter(Boolean).map((line) => {
    const [where, match] = line.split('\0');
    const file = where.slice(ref.length + 1);
    const target = match.split('/').pop().replace(/\.git$/i, '').replace(/[._-]+$/, '');
    return { target, file, manifest: MANIFESTS.has(basename(file)) };
  });
}

async function inPool(items, fn, concurrency = 6) {
  const queue = items.map((item, i) => [item, i]);
  const out = new Array(items.length);
  async function worker() {
    for (let next = queue.shift(); next; next = queue.shift()) out[next[1]] = await fn(next[0]);
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  return out;
}

// Scan a folder of repositories: the public ones with their evidence, and how many are private.
export async function scanWorkspace(root, { owner, ignore = [], isPublic = anonymousLsRemote, now = Date.now() }) {
  const found = await candidates(root, owner, ignore);
  const open = await inPool(found, (c) => isPublic(c.url));
  const repos = [];
  for (const c of found.filter((_, i) => open[i])) {
    const ref = await servedRef(c.path);
    let supervised = true;
    try { await git(c.path, ['cat-file', '-e', `${ref}:.ai/manifest.yaml`]); } catch { supervised = false; }
    repos.push({ name: c.name, host: c.host, url: c.url, supervised, mentions: await mentions(c.path, ref, owner) });
  }
  return { at: new Date(now).toISOString().slice(0, 10), private: open.filter((x) => !x).length, repos };
}

// The scan the committed snapshot records, for a refresh without the workspace. The centre is
// always marked supervised; whether its scan found the marker shows in its derived edge.
export function scanOf(eco) {
  const derived = eco.relations.filter((e) => e.derived && e.kind !== 'supervised by');
  const marked = (r) => (r.name === eco.center
    ? eco.relations.some((e) => e.derived && e.kind === 'supervised by' && e.from === r.name)
    : r.supervised);
  return {
    at: eco.scan.at,
    private: eco.scan.private,
    repos: eco.repos.filter((r) => r.local).map((r) => ({
      name: r.name, host: r.host, url: r.url, supervised: marked(r), edges: derived.filter((e) => e.from === r.name),
    })),
  };
}

// ---------- the snapshot ----------

// One edge per pair, from mentions: a dependency manifest makes it 'uses', any other file
// 'links to'. The evidence names the first file, in path order.
export function mentionEdges(repo, nameOf) {
  const best = new Map();
  for (const m of [...repo.mentions].sort((a, b) => a.file.localeCompare(b.file))) {
    const to = nameOf(m.target);
    if (!to || to === repo.name) continue;
    const kind = m.manifest ? 'uses' : 'links to';
    const prev = best.get(to);
    if (!prev || (prev.kind === 'links to' && kind === 'uses')) {
      best.set(to, { from: repo.name, to, kind, why: kind === 'uses' ? `a dependency in ${m.file}` : `named in ${m.file}`, derived: true });
    }
  }
  return [...best.values()];
}

// Pure: merge the forge listings, the scan and the reviewed relations into the snapshot.
export function buildEcosystem({ relations, github, gitlab, scan }) {
  if (relations.schema !== RELATIONS_SCHEMA) throw new Error(`expected ${RELATIONS_SCHEMA}`);
  const byName = new Map();
  for (const r of [...gitlab, ...github]) {
    const prev = byName.get(r.name);
    byName.set(r.name, prev ? { ...r, mirrors: [prev.url] } : { ...r, mirrors: [] });
  }
  const own = new Map(relations.nodes.map((n) => [n.name, { topics: [], mirrors: [], pages: '', ...n }]));
  const alias = new Map(relations.nodes.filter((n) => n.repo).map((n) => [n.repo.toLowerCase(), n.name]));
  const listed = (name) => own.has(name) || byName.has(name);
  // A scanned repository joins only when the forge's public listing names it too.
  const local = new Map();
  for (const r of scan.repos) {
    const name = alias.get(r.name.toLowerCase()) || r.name;
    if (listed(name)) local.set(name, { ...r, name });
  }
  const named = new Set([relations.center, ...local.keys()]);
  for (const e of relations.relations) { named.add(e.from); named.add(e.to); }
  for (const name of named) {
    if (!listed(name)) throw new Error('a relation names a repository that is not a public, active repository of the owner');
  }
  const lower = new Map([...named].map((n) => [n.toLowerCase(), n]));
  const nameOf = (target) => lower.get(alias.get(target.toLowerCase()) || target.toLowerCase());
  const edges = relations.relations.map(({ from, to, kind, why }) => ({ from, to, kind, why, derived: false }));
  const has = (e) => edges.some((x) => x.from === e.from && x.to === e.to && x.kind === e.kind);
  const hub = relations.derive.supervised_by;
  for (const r of [...local.values()].sort((a, b) => a.name.localeCompare(b.name))) {
    const supervisedBy = { from: r.name, to: hub, kind: 'supervised by', why: `${relations.derive.marker} in the repository`, derived: true };
    if (r.supervised && r.name !== hub && named.has(hub) && !has(supervisedBy)) edges.push(supervisedBy);
    const derived = r.mentions ? mentionEdges(r, nameOf) : r.edges.filter((e) => named.has(e.to));
    for (const e of derived) if (!has(e)) edges.push(e);
  }
  const repos = [...named].sort().map((name) => {
    const l = local.get(name);
    return { ...(own.get(name) || byName.get(name)), public: true, local: Boolean(l), supervised: Boolean(l?.supervised) || name === relations.center };
  });
  const all = [...byName.values()];
  const languages = {};
  for (const r of all) if (r.language) languages[r.language] = (languages[r.language] || 0) + 1;
  return {
    schema: ECOSYSTEM_SCHEMA,
    owner: relations.owner,
    center: relations.center,
    scan: { at: scan.at, public: local.size, private: scan.private },
    totals: {
      public_active: all.length,
      github: github.length,
      gitlab: gitlab.length,
      supervised: repos.filter((r) => r.supervised).length,
      languages: Object.entries(languages).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, 12).map(([language, n]) => ({ language, repos: n })),
    },
    repos,
    relations: edges,
  };
}

// Offline: the committed snapshot is well-formed, public-only, derived from a scan, and agrees
// with relations.json.
export function checkEcosystem(eco, relations) {
  const problems = [];
  try { ecosystemGraph(eco, relations.center); } catch (e) { problems.push(e.message); return problems; }
  const names = new Set(eco.repos.map((r) => r.name));
  if (!names.has(relations.center)) problems.push('the centre is missing');
  const s = eco.scan || {};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s.at || '') || !Number.isInteger(s.private) || !Number.isInteger(s.public)) {
    problems.push('the snapshot does not record its workspace scan (a date and two counts)');
  }
  const reviewed = new Set(relations.relations.flatMap((e) => [e.from, e.to]));
  for (const r of eco.repos) {
    if (r.public !== true) problems.push('a repository is not marked public');
    if (!/^https:\/\/(github\.com|gitlab\.com)\//.test(r.url)) problems.push('a repository URL is not a public forge URL');
    if (!r.local && r.name !== relations.center && !reviewed.has(r.name)) {
      problems.push(`${r.name} is neither found by the scan nor named by a reviewed relation`);
    }
  }
  for (const e of eco.relations) {
    if (!names.has(e.from) || !names.has(e.to)) problems.push('a relation points outside the snapshot');
    if (e.derived && !DERIVED_KINDS.includes(e.kind)) problems.push(`a derived relation has the unknown kind ${e.kind}`);
  }
  for (const want of relations.relations) {
    const hit = eco.relations.some((e) => e.from === want.from && e.to === want.to && e.kind === want.kind);
    if (!hit) {
      problems.push(`relation ${want.from} -> ${want.to} is not in the snapshot; run the refresh`);
    }
  }
  return problems;
}

const arg = (argv, flag) => argv.flatMap((a, i) => (a === flag && argv[i + 1] ? [argv[i + 1]] : []));

export async function main(argv, {
  fetchImpl = globalThis.fetch, dir = PUBLIC, env = process.env, log = console.log, err = console.error,
  isPublic = anonymousLsRemote, now = Date.now(),
} = {}) {
  const relations = JSON.parse(readFileSync(resolve(dir, 'relations.json'), 'utf8'));
  const target = resolve(dir, 'ecosystem.json');
  if (argv.includes('--check')) {
    const eco = JSON.parse(readFileSync(target, 'utf8'));
    const problems = checkEcosystem(eco, relations);
    for (const p of problems) err(`ecosystem: ${p}`);
    log(`ecosystem check: ${eco.repos.length} repositories, ${eco.relations.length} relations, ${problems.length} problems`);
    return problems.length ? 1 : 0;
  }
  const [root] = arg(argv, '--scan');
  if (!root && !existsSync(target)) {
    err('ecosystem: no snapshot to refresh; run with --scan DIR on the owner\'s machine');
    return 2;
  }
  const owner = relations.owner;
  const ignore = [...arg(argv, '--ignore'), ...(env.ECOSYSTEM_IGNORE || '').split(':').filter(Boolean)];
  const scan = root
    ? await scanWorkspace(resolve(root), { owner, ignore, isPublic, now })
    : scanOf(JSON.parse(readFileSync(target, 'utf8')));
  const [github, gitlab] = await Promise.all([
    listGithub(fetchImpl, owner, env.GITHUB_TOKEN || env.GH_TOKEN),
    listGitlab(fetchImpl, owner),
  ]);
  const eco = buildEcosystem({ relations, github, gitlab, scan });
  writeFileSync(target, `${JSON.stringify(eco, null, 2)}\n`);
  log(`ecosystem: ${eco.repos.length} repositories (${eco.scan.public} found in the workspace, ${eco.scan.private} private left unnamed), `
    + `${eco.relations.length} relations, from ${eco.totals.public_active} public active repositories`);
  return 0;
}

/* c8 ignore next 3 -- CLI entry; main() is what the tests run */
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; });
}
