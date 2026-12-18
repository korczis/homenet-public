#!/usr/bin/env node
// Generate the public README.md and its figures (docs/figures/*.svg) from the public data.
//
//   node scripts/readme.mjs [--root DIR]           write README.md and docs/figures/ under DIR
//   node scripts/readme.mjs [--root DIR] --check   exit 1 when any of them is stale
//
// DIR defaults to the repository root (site/..). It refuses the private repository (a root with
// inventory/), whose README is its own: there, scripts/export-tree.mjs writes the public tree.
import { KINDS, entities } from '../src/lib/routes.mjs';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  summary, linkKinds, countBy, shortestPath, chokepoints, decisionsMarkdown, ecosystemGraph, KIND_TEXT,
  pipeline, installSteps, alertRules, algoglyphPaths, ALGOGLYPH_URL, positioning,
} from '../src/lib/model.mjs';
import { topology, dnsSequence, observabilityFlow, reviewLoop, toolingFlow, installFlow } from '../src/lib/diagrams.mjs';
import { PAGES, REPO_URL, INSTALL } from '../src/lib/site.mjs';
import { canonical, pageUrl, siteUrl } from '../src/lib/links.mjs';
import { figures } from './figures.mjs';
import { readData } from '../src/lib/source.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_ROOT = resolve(HERE, '../..');
export const SKIP = new Set(['node_modules', 'dist', '.git', '.build', 'test-results', 'playwright-report', 'coverage']);

export function frontmatter(text) {
  const m = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (!m) return null;
  return Object.fromEntries(m[1].split('\n').filter((l) => l.includes(':')).map((l) => {
    const i = l.indexOf(':');
    return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"(.*)"$/, '$1')];
  }));
}

// Every folder README under root with its frontmatter, for the repository map.
export function folderMap(root) {
  const rows = [];
  const visit = (dir) => {
    for (const name of readdirSync(dir).sort()) {
      if (SKIP.has(name)) continue;
      const path = join(dir, name);
      if (!statSync(path).isDirectory()) continue;
      const readme = join(path, 'README.md');
      if (existsSync(readme)) {
        const fm = frontmatter(readFileSync(readme, 'utf8')) || {};
        rows.push({ path: relative(root, path), title: fm.title || name, description: fm.description || '', audience: fm.audience || '' });
      }
      visit(path);
    }
  };
  visit(root);
  return rows;
}

const mermaid = (src) => ['```mermaid', src, '```'].join('\n');

// One repository's relations in words: its own edges, then incoming ones grouped by kind
// (named up to three, counted beyond).
export function relationText(g, name) {
  const out = g.edges.filter((e) => e.from === name).map((e) => `${e.kind} ${e.to}`);
  const incoming = countBy(g.edges.filter((e) => e.to === name), 'kind');
  for (const { key, value } of incoming) {
    const from = g.edges.filter((e) => e.to === name && e.kind === key).map((e) => e.from);
    out.push(value > 3 ? `${key} it: ${value} repositories` : `${from.join(', ')} ${key} it`);
  }
  return out.join('; ');
}

export function pathLines(data) {
  const g = algoglyphPaths(data);
  if (!g.routes.length) return [];
  return [
    `**Shortest paths**, computed by [algoglyph](${ALGOGLYPH_URL})${g.version ? ` ${g.version}` : ''} over MCP when the data is exported `
      + `(cost of each link kind as above; [light one up on the topology](${pageUrl('network', { from: g.from[0] })})):`,
    '',
    `| From | ${g.to.join(' | ')} |`,
    `| --- | ${g.to.map(() => '---').join(' | ')} |`,
    ...g.from.map((f) => `| ${f} | ${g.to.map((t) => { const r = g.route(f, t); return r ? `${r.path.join(' → ')} (${r.cost})` : '-'; }).join(' | ')} |`),
    '',
  ];
}

export function alertLines(data) {
  const a = alertRules(data);
  if (!a.rules.length) return [];
  const count = (sev) => a.rules.filter((r) => r.severity === sev).length;
  return [
    `Prometheus evaluates ${a.rules.length} alert rules; ${a.severities.map((sev) => `${count(sev)} ${sev}`).join(', ')}. `
      + 'Only `page` reaches the phone at once; the message is the rule\'s short summary with the machine\'s public name.',
    '',
    '| Group | ' + a.severities.join(' | ') + ' |',
    '| --- | ' + a.severities.map(() => '---:').join(' | ') + ' |',
    ...a.groups.map((g, j) => `| ${g} | ${a.severities.map((_s, i) => a.matrix[i][j]).join(' | ')} |`),
    '',
  ];
}

const cell = (text) => String(text).replace(/\|/g, '\\|');
const shortVoices = (voices) => voices.map((v) => v.split(' (')[0]).join(', ');

export function compareLines(data) {
  const c = positioning(data);
  if (!c.statement) return [];
  return [
    '## How it compares',
    '',
    c.statement,
    '',
    `From consensus round ${c.round}: two independent language-model reviews of the public export, named on every row. `
      + `[Filter it by category](${pageUrl('compare')}).`,
    '',
    '| Tool | Category | What it does better than homenet | Raised by |',
    '| --- | --- | --- | --- |',
    ...c.market.map((m) => `| ${cell(m.tool)} | ${cell(m.category)} | ${cell(m.better)} | ${shortVoices(m.voices)} |`),
    '',
    '**What is distinctive** (both reviewers):',
    '',
    ...c.advantages.map((a) => `- **${a.title}.** ${a.text}`),
    '',
    '**What homenet does not claim:**',
    '',
    ...c.notClaims.map((n) => `- ${n.text} (${shortVoices(n.voices)})`),
    '',
    `**Round ${c.round}, what was agreed** (${c.statuses.map((x) => `${x.value} ${x.key}`).join(', ')}):`,
    '',
    '| # | Point | Status | Resolution |',
    '| --- | --- | --- | --- |',
    ...c.resolutions.map((r) => `| ${r.id} | ${cell(r.point)} | ${r.status} | ${cell(r.resolution)} |`),
    '',
  ];
}

// What the core measured (data.measured): the figures and a line per machine that did not answer.
export function measuredLines(data) {
  const m = data.measured;
  if (!m) return [];
  const up = m.hosts.filter((h) => h.up).length;
  const ports = m.hosts.reduce((n, h) => n + h.services.length, 0);
  const silent = m.hosts.filter((h) => !h.up).map((h) => `**${h.name}**`);
  return [
    '## Measured, not remembered',
    '',
    `On ${m.measured_at} ${m.vantage} measured the network with fping, traceroute and nmap (${Object.entries(m.tools).map(([t, v]) => `${t} ${v}`).join(', ')}) `
      + `and read each fleet machine's kernel, OS and load over SSH: ${up} of ${m.hosts.length} machines answered, ${ports} TCP ports were open, `
      + `and the way out is ${m.internet.hops.length} hops long.${silent.length ? ` Silent that day: ${silent.join(', ')}.` : ''} `
      + `[Every number, by machine](${pageUrl('measured')}).`,
    '',
    '![Round trip per machine](docs/figures/measured.svg)',
    '',
    '![Hops to the internet](docs/figures/hops.svg)',
    '',
    '![Open ports per machine](docs/figures/ports.svg)',
    '',
  ];
}

export function renderReadme(data, eco, map, script = null) {
  const s = summary(data);
  const kinds = linkKinds(data);
  const roles = countBy(data.hosts, 'role');
  const away = data.hosts.filter((h) => h.attachment === 'tailnet').map((h) => h.name).pop();
  const nas = data.hosts.find((h) => h.role === 'nas' && !h.tailnet)?.name;
  const route = away && nas ? shortestPath(data, away, nas) : null;
  const choke = route ? chokepoints(data, away, nas) : [];
  const g = ecosystemGraph(eco, eco.center);
  const pageRows = PAGES.map((pg) => `| [${pg.title}](${pageUrl(pg.id)}) | ${pg.lead} |`);
  const out = [
    '---',
    'title: homenet',
    'description: A home network kept as code, published as an anonymised, derived public view.',
    'audience: anyone curious how a small network can be run with the discipline of a software project',
    '---',
    '',
    '<!-- Generated by site/scripts/readme.mjs from public/homenet.json and public/ecosystem.json. Do not edit by hand: run `yarn readme` in site/. -->',
    '',
    '# homenet',
    '',
    `**A home network kept as code.** ${s.hosts} machines, ${s.links} links, ${s.resolvers} DNS resolvers, `
      + `${s.agents} metrics agents, ${s.adrs} architecture decisions and ${s.resolutions} binding resolutions, `
      + 'all described once and everything else derived.',
    '',
    `**Live site: [${siteUrl().replace('https://', '')}](${siteUrl()})**: interactive topology, a DNS simulator, charts, decisions and the ecosystem.`,
    '',
    '| Page | What it shows |',
    '| --- | --- |',
    ...pageRows,
    '',
    '## What this is, in plain words',
    '',
    'A household has a handful of computers: a couple of always-on servers, a storage box, a switch with Wi-Fi, '
      + 'laptops that travel. Most homes run that by memory. This one is run like a software project:',
    '',
    '- **One source of truth.** Every machine is described once, in a private inventory. DNS configs, diagrams, '
      + 'this README and the site are generated from it.',
    `- **One name per machine.** Every machine is \`<name>.${data.dns.zone}\`, at home and away.`,
    '- **Measured, not remembered.** A check compares the inventory with the live network and fails on any difference.',
    '- **Consensus first.** A change starts as a written decision, reviewed by independent language models and by '
      + 'the other agent sessions that run services on the same machines.',
    '- **Nothing private published.** This repository holds pseudonyms and design only. The private side scans '
      + 'the exact tree for its real private words before every sync, and this repository\'s CI refuses any address '
      + 'or MAC; the private words themselves are never published, not even hashed.',
    '- **Every thing has its own page.** Each machine, link, service, alert rule, decision, open port and related '
      + `project gets a derived, linked, searchable page on [the site](${siteUrl()}), with a JSON API, an OpenAPI `
      + `document, [llms.txt](${siteUrl('llms.txt')}) and an MCP server for programs and AI agents.`,
    '',
    '## The network',
    '',
    `**Machines by role:** ${roles.map((r) => `${r.key} ${r.value}`).join(', ')}. `
      + `**Links by kind:** ${kinds.map((k) => `${k.kind} ${k.links} (${KIND_TEXT[k.kind] || k.kind}, cost ${k.cost})`).join(', ')}.`,
    '',
    mermaid(topology(data)),
    '',
    '![Topology laid out by ELK](docs/figures/topology.svg)',
    '',
    ...pathLines(data),
    ...measuredLines(data),
    '## DNS: one name, two answers',
    '',
    `${data.dns.resolvers.join(' and ')} run Unbound for \`${data.dns.zone}\` and forward everything else to `
      + `${data.dns.upstream.join(' and ')} over DNS-over-TLS. The resolver has ${data.dns.views.length} views `
      + `(${data.dns.views.join(', ')}): a question from the LAN gets the LAN address, a question over Tailscale gets `
      + `the tailnet address. [Try it in the simulator](${pageUrl('dns')}).`,
    '',
    mermaid(dnsSequence(data)),
    '',
    '## Observability',
    '',
    `${s.agents} machines run a Grafana Alloy agent; ${s.probes} blackbox probes test services from outside. `
      + 'Prometheus keeps the metrics, TimescaleDB the hourly rollups and alert history, Grafana draws them, and '
      + `Alertmanager pages through ntfy. Roles that may page: ${data.monitoring.page_roles.join(', ')}.`,
    '',
    mermaid(observabilityFlow(data)),
    '',
    ...pipeline(data).nodes.map((n) => `- **${n.label}** (${n.host}): ${n.text}`),
    '',
    `[Break a part in the interactive pipeline](${pageUrl('observability')}) to see what goes silent and who still finds out.`,
    '',
    ...alertLines(data),
    '<p><img src="docs/figures/roles.svg" alt="Machines, agents and paging by role (ECharts)" width="62%"> '
      + '<img src="docs/figures/os.svg" alt="Operating systems and architectures (ECharts sunburst)" width="36%"></p>',
    '',
    '## Decisions',
    '',
    mermaid(reviewLoop()),
    '',
    decisionsMarkdown(data).replace(/^## /gm, '### '),
    '## Tooling: Majordomus and algoglyph',
    '',
    '[Majordomus](https://majordomus.dev) supervises the private repository: blocking rules, gates, a task lifecycle '
      + 'that makes work prove itself, and a mesh of peer sessions to consult. '
      + '[algoglyph](https://korczis.github.io/algoglyph/) gets the topology and answers shortest-path questions.',
    '',
    mermaid(toolingFlow()),
    '',
    route
      ? `Example, computed from \`links[]\` with the same Dijkstra: from **${away}** to **${nas}** the cheapest route is `
        + `**${route.path.join(' → ')}** (cost ${route.cost}, ${route.expansions} expansions)`
        + `${choke.length ? `; single points of failure on it: **${choke.join(', ')}**` : ''}. `
        + `[Change the endpoints](${pageUrl('tooling')}).`
      : '',
    '',
    ...compareLines(data),
    '## Ecosystem',
    '',
    `homenet is one of ${eco.totals.public_active} public, active repositories of its owner (${eco.totals.github} on GitHub, `
      + `${eco.totals.gitlab} on GitLab); ${eco.totals.supervised} are supervised by Majordomus. The relations below are derived `
      + 'from each repository\'s own `.ai/manifest.yaml` plus a small hand-reviewed file, `public/relations.json`.',
    '',
    '![homenet among related repositories](docs/figures/ecosystem.svg)',
    '',
    '| Repository | Relation | Language | Site |',
    '| --- | --- | --- | --- |',
    ...g.nodes.filter((n) => !n.center).map((n) => {
      const rel = relationText(g, n.name);
      return `| [${n.name}](${n.url}) | ${rel} | ${n.language || '-'} | ${n.pages ? `[site](${n.pages})` : '-'} |`;
    }),
    '',
    '![Languages](docs/figures/languages.svg)',
    '',
    '## Join homenet',
    '',
    'A new machine joins with one line:',
    '',
    '```sh',
    INSTALL,
    '```',
    '',
    script ? `The script is [\`public/install.sh\`](public/install.sh); read it first. ` : 'The script is not published yet; the steps below are its design. ',
    `[The install page](${pageUrl('install')}) shows it line by line.`,
    '',
    mermaid(installFlow(installSteps(script, data))),
    '',
    `**Majordomus hosting.** ${data.dns.resolvers[0]} hosts the shared [Majordomus](https://majordomus.dev) mesh hub, reachable only `
      + 'over the tailnet. A joined machine gets a place on the board of who works on what, handovers and decisions that '
      + 'follow the work between machines, reviews by peer sessions, offloaded builds, and the same rules and gates in every supervised repository.',
    '',
    '## Every thing has its own page',
    '',
    `The site derives one page per entity of the data (${[...entities(data, eco).values()].length} in all) and links it from every place that names it; `
      + 'each kind has a searchable, sortable catalogue, and a global search (`/`) reaches any of them.',
    '',
    '![Pages per kind](docs/figures/catalogue.svg)',
    '',
    '| Catalogue | What it lists |',
    '| --- | --- |',
    ...KINDS.map((k) => `| [${k.plural}](${canonical(k.index)}) | ${k.lead} |`),
    '',
    `For programs: [the JSON API](${pageUrl('api')}) with its [OpenAPI document](${siteUrl('api/openapi.json')}), `
      + `[llms.txt](${siteUrl('llms.txt')}), and an MCP server: \`claude mcp add homenet -- node site/mcp/server.mjs\`.`,
    '',
    '## How this repository works',
    '',
    mermaid([
      'flowchart LR',
      '  P["private repository<br/>(inventory, gates)"] -- "export + leak gate" --> J["public/homenet.json"]',
      '  API["GitHub and GitLab<br/>public APIs"] -- "daily refresh" --> E["public/ecosystem.json"]',
      '  J --> B["site/scripts/build.mjs"]',
      '  E --> B',
      '  J --> R["site/scripts/readme.mjs"]',
      '  E --> R',
      '  B --> L{"leak gate<br/>+ tests"}',
      '  R --> L',
      '  L -- pass --> GP["GitHub Pages"]',
      '  GP --> V["production check<br/>(Playwright on the live URL)"]',
    ].join('\n')),
    '',
    '- **Data**: `public/homenet.json` (schema `homenet.public/v1`) is exported by the private repository after its own '
      + 'leak gate passes: before every sync it scans the exact public tree for its real private words. '
      + 'The private words themselves are never published, not even hashed: a hash of a short word is found by a dictionary. '
      + 'This repository\'s CI keeps the generic check: no IPv4, IPv6 or MAC address anywhere.',
    '- **Site**: a [Next.js](https://nextjs.org) static export (React, TypeScript), with [Flowbite](https://flowbite.com) '
      + 'on Tailwind for the shell, [Cytoscape.js](https://js.cytoscape.org) for graphs (laid out by [ELK](https://eclipse.dev/elk/) at build time), [Apache ECharts](https://echarts.apache.org) '
      + 'for charts, [Mermaid](https://mermaid.js.org) for diagrams, [marked](https://marked.js.org) for Markdown and '
      + '[sql.js](https://sql.js.org) for SQL in the browser. Every view keeps its parameters in the address and can be maximized (Escape restores).',
    '- **Figures in this README** are rendered at build time by ECharts (server-side SVG) and, for graphs, as SVG at the positions ELK computes for the site; '
      + '`yarn readme:check` fails CI when one is stale.',
    '- **Automation**: every push rebuilds, gates, tests and deploys, then a Playwright run checks the live site at the '
      + 'deployed commit. The ecosystem snapshot refreshes itself daily.',
    '',
    '## Repository map',
    '',
    'Every folder has a `README.md` with frontmatter (`title`, `description`, `audience`); this table is read from them.',
    '',
    '| Folder | What it is | For |',
    '| --- | --- | --- |',
    ...map.map((r) => `| [\`${r.path}/\`](${r.path}/) | **${r.title}**: ${r.description} | ${r.audience} |`),
    '',
    '## Run it yourself',
    '',
    '```sh',
    'cd site',
    'yarn install',
    'yarn build            # site/out/',
    'yarn readme           # README.md and docs/figures/',
    'yarn test             # unit tests with coverage',
    'yarn e2e              # Playwright, real browser',
    'yarn verify           # everything CI runs',
    'node scripts/serve.mjs  # http://localhost:4173/homenet-public/',
    '```',
    '',
    `See [\`docs/publishing.md\`](docs/publishing.md) for the publishing contract. Source: [${REPO_URL.replace('https://', '')}](${REPO_URL}). Licence: [General Honest License (GHL)](LICENSE.md).`,
    '',
  ];
  return withContents(out).join('\n');
}

// The anchor GitHub and GitLab give a heading: lower case, punctuation dropped, spaces as hyphens.
export const anchor = (heading) => heading.toLowerCase().replace(/[^a-z0-9 -]/g, '').trim().replace(/ /g, '-');

// One row of links to every section, derived from the headings, put before the first section.
export function withContents(lines) {
  const heads = lines.flatMap((l) => l.split('\n')).filter((l) => l.startsWith('## ')).map((l) => l.slice(3));
  const first = lines.findIndex((l) => l.startsWith('## '));
  const row = `**Contents:** ${heads.map((h) => `[${h}](#${anchor(h)})`).join(' · ')}`;
  return [...lines.slice(0, first), row, '', ...lines.slice(first)];
}

export function renderAll(root) {
  const { data, eco, script } = readData(root);
  const files = { 'README.md': renderReadme(data, eco, folderMap(root), script) };
  for (const [name, svg] of Object.entries(figures(data, eco))) files[`docs/figures/${name}`] = svg;
  return files;
}

export function stale(root, files) {
  return Object.entries(files).filter(([rel, text]) => {
    const path = join(root, rel);
    return !existsSync(path) || readFileSync(path, 'utf8') !== text;
  }).map(([rel]) => rel);
}

export function write(root, files) {
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, rel)), { recursive: true });
    writeFileSync(join(root, rel), text);
  }
}

export function main(argv, { log = console.log, err = console.error } = {}) {
  const i = argv.indexOf('--root');
  const root = i >= 0 ? resolve(argv[i + 1]) : DEFAULT_ROOT;
  if (existsSync(join(root, 'inventory'))) {
    err('refused: this is the private repository; write the public tree with scripts/export-tree.mjs');
    return 2;
  }
  const files = renderAll(root);
  const old = stale(root, files);
  if (argv.includes('--check')) {
    for (const f of old) err(`stale: ${f} (run: yarn readme)`);
    log(`readme check: ${Object.keys(files).length} files, ${old.length} stale`);
    return old.length ? 1 : 0;
  }
  write(root, files);
  log(`readme: wrote ${Object.keys(files).length} files, ${old.length} changed`);
  return 0;
}

/* c8 ignore next 3 -- CLI entry; main() is what the tests run */
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
