#!/usr/bin/env node
// Derive public/ecosystem.json: homenet among the owner's related public repositories.
//
//   node scripts/ecosystem.mjs           refresh from the public GitHub and GitLab APIs
//   node scripts/ecosystem.mjs --check   validate the committed snapshot offline
//
// Only public data is read (anonymous APIs list public repositories only, and the script
// filters on the visibility flag again). Forks and archived repositories are dropped. A
// repository is placed in the graph when public/relations.json names it, or when its own
// .ai/manifest.yaml shows it is supervised by Majordomus (a derived 'supervised by' edge).
// Every name here is already public on its forge; the private repository scans the exported
// tree with the real private words before every sync (just leak-scan).
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ECOSYSTEM_SCHEMA, ecosystemGraph } from '../src/lib/model.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
export const PUBLIC = resolve(HERE, '../../public');
export const RELATIONS_SCHEMA = 'homenet.relations/v1';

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
    activeAt: r.pushed_at || r.updated_at || '',
    pages: r.has_pages ? `https://${owner}.github.io/${r.name === `${owner}.github.io` ? '' : `${r.name}/`}` : '',
    branch: r.default_branch,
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
      activeAt: p.last_activity_at || '',
      branch: p.default_branch,
    }));
}

export function markerUrl(repo, owner, marker) {
  return repo.host === 'github'
    ? `https://raw.githubusercontent.com/${owner}/${repo.name}/${repo.branch}/${marker}`
    : `https://gitlab.com/${owner}/${repo.name}/-/raw/${repo.branch}/${marker}`;
}

export async function probe(fetchImpl, url) {
  try {
    const res = await request(fetchImpl, url, { method: 'HEAD' });
    return res.ok;
  } catch {
    return false;
  }
}

// Only repositories pushed within `days` are probed: supervision is recent by nature, and the
// forges rate-limit anonymous file requests.
export async function supervised(fetchImpl, repos, owner, marker, { concurrency = 4, days = 365, now = Date.now() } = {}) {
  const out = new Set();
  const since = now - days * 86400000;
  const queue = repos.filter((r) => r.branch && Date.parse(r.activeAt) >= since);
  async function worker() {
    for (let r = queue.shift(); r; r = queue.shift()) {
      if (await probe(fetchImpl, markerUrl(r, owner, marker))) out.add(r.name);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  return out;
}

// Pure: merge listings, relations and the supervised set into the snapshot.
export function buildEcosystem({ relations, github, gitlab, supervisedSet }) {
  if (relations.schema !== RELATIONS_SCHEMA) throw new Error(`expected ${RELATIONS_SCHEMA}`);
  const byName = new Map();
  for (const r of [...gitlab, ...github]) {
    const prev = byName.get(r.name);
    byName.set(r.name, prev ? { ...r, mirrors: [prev.url] } : { ...r, mirrors: [] });
  }
  const own = new Map(relations.nodes.map((n) => [n.name, { topics: [], mirrors: [], ...n }]));
  const hub = relations.derive.supervised_by;
  const edges = relations.relations.map(({ from, to, kind, why }) => ({ from, to, kind, why, derived: false }));
  for (const name of [...supervisedSet].sort()) {
    if (name === hub) continue;
    if (edges.some((e) => e.from === name && e.to === hub && e.kind === 'supervised by')) continue;
    edges.push({ from: name, to: hub, kind: 'supervised by', why: `${relations.derive.marker} in the repository`, derived: true });
  }
  const named = new Set(edges.flatMap((e) => [e.from, e.to]));
  for (const name of named) {
    if (!own.has(name) && !byName.has(name)) {
      throw new Error('a relation names a repository that is not a public, active repository of the owner');
    }
  }
  const repos = [...named].sort().map((name) => {
    const r = own.get(name) || byName.get(name);
    const { branch, activeAt, ...rest } = r;
    return { ...rest, public: true, supervised: supervisedSet.has(name) || name === relations.center };
  });
  const kept = new Set(repos.map((r) => r.name));
  const all = [...byName.values()];
  const languages = {};
  for (const r of all) if (r.language) languages[r.language] = (languages[r.language] || 0) + 1;
  return {
    schema: ECOSYSTEM_SCHEMA,
    owner: relations.owner,
    center: relations.center,
    totals: {
      public_active: all.length,
      github: github.length,
      gitlab: gitlab.length,
      supervised: supervisedSet.size,
      languages: Object.entries(languages).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, 12).map(([language, repos]) => ({ language, repos })),
    },
    repos,
    relations: edges.filter((e) => kept.has(e.from) && kept.has(e.to)),
  };
}

// Offline: the committed snapshot is well-formed, public-only and agrees with relations.json.
export function checkEcosystem(eco, relations) {
  const problems = [];
  try { ecosystemGraph(eco, relations.center); } catch (e) { problems.push(e.message); return problems; }
  const names = new Set(eco.repos.map((r) => r.name));
  if (!names.has(relations.center)) problems.push('the centre is missing');
  for (const r of eco.repos) {
    if (r.public !== true) problems.push('a repository is not marked public');
    if (!/^https:\/\/(github\.com|gitlab\.com)\//.test(r.url)) problems.push('a repository URL is not a public forge URL');
  }
  for (const e of eco.relations) {
    if (!names.has(e.from) || !names.has(e.to)) problems.push('a relation points outside the snapshot');
  }
  for (const want of relations.relations) {
    const hit = eco.relations.some((e) => e.from === want.from && e.to === want.to && e.kind === want.kind);
    if (!hit) {
      problems.push(`relation ${want.from} -> ${want.to} is not in the snapshot; run the refresh`);
    }
  }
  return problems;
}

export async function main(argv, {
  fetchImpl = globalThis.fetch, dir = PUBLIC, env = process.env, log = console.log, err = console.error,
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
  const owner = relations.owner;
  const [github, gitlab] = await Promise.all([
    listGithub(fetchImpl, owner, env.GITHUB_TOKEN || env.GH_TOKEN),
    listGitlab(fetchImpl, owner),
  ]);
  const supervisedSet = await supervised(fetchImpl, [...github, ...gitlab], owner, relations.derive.marker);
  const eco = buildEcosystem({ relations, github, gitlab, supervisedSet });
  writeFileSync(target, `${JSON.stringify(eco, null, 2)}\n`);
  log(`ecosystem: ${eco.repos.length} repositories, ${eco.relations.length} relations from ${eco.totals.public_active} public active repositories`);
  return 0;
}

/* c8 ignore next 3 -- CLI entry; main() is what the tests run */
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; });
}
