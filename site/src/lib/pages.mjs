// The page registry and every page's server-rendered body. Node only (scripts/build.mjs).
// Static text carries derived facts (counts, names) so a reader without JavaScript still sees
// them; the client modules in src/client/ turn the frames into interactive models.
import {
  summary, linkKinds, countBy, nodes, neighbours, decisionsMarkdown, ROLE_TEXT, KIND_TEXT,
  shortestPath, chokepoints, pipeline, installSteps, alertRules, algoglyphPaths, ALGOGLYPH_URL,
  positioning,
} from './model.mjs';
import { topology, dnsSequence, observabilityFlow, reviewLoop, toolingFlow, installFlow } from './diagrams.mjs';
import {
  esc, icon, card, stat, badge, table, frame, select, checkbox, alert, highlightShell,
} from './html.mjs';

export const REPO_URL = 'https://github.com/korczis/homenet-public';
export const PAGES_URL = 'https://korczis.github.io/homenet-public/';
export const INSTALL = `curl -fsSL ${PAGES_URL}install.sh | sh`;

export const PAGES = [
  { id: 'overview', file: 'index.html', title: 'Overview', lead: 'What homenet is and how it is kept.' },
  { id: 'network', file: 'network.html', title: 'Network', lead: 'Every machine and every link, as a graph you can filter.' },
  { id: 'dns', file: 'dns.html', title: 'DNS', lead: 'One name per machine, answered differently at home and away.' },
  { id: 'observability', file: 'observability.html', title: 'Observability', lead: 'What is measured, where it goes, and who gets woken up.' },
  { id: 'decisions', file: 'decisions.html', title: 'Decisions', lead: 'Architecture decisions and the consensus rounds that shaped them.' },
  { id: 'tooling', file: 'tooling.html', title: 'Tooling', lead: 'Majordomus, algoglyph and the review loop.' },
  { id: 'compare', file: 'compare.html', title: 'How it compares', lead: 'Where homenet stands among the tools that solve the same problems, and what it does not claim.' },
  { id: 'ecosystem', file: 'ecosystem.html', title: 'Ecosystem', lead: 'homenet among the owner\'s related public projects.' },
  { id: 'install', file: 'install.html', title: 'Install / join', lead: 'How a new machine joins homenet, and what it gets from the Majordomus hub.' },
];

const mermaid = (src) => `<pre class="diagram overflow-x-auto text-sm" data-mermaid>${esc(src)}</pre>`;
const p = (text) => `<p class="mb-4 text-base text-gray-500 dark:text-gray-400">${text}</p>`;
const grid = (cols, items) => `<div class="grid grid-cols-1 gap-4 ${cols}">${items.join('')}</div>`;
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function sidebar(active) {
  const items = PAGES.map((pg) => {
    const on = pg.id === active;
    return `<li><a href="${pg.file}" data-nav="${pg.id}"${on ? ' aria-current="page"' : ''} class="flex items-center p-2 text-base font-normal text-gray-900 rounded-lg hover:bg-gray-100 group dark:text-gray-200 dark:hover:bg-gray-700${on ? ' bg-gray-100 dark:bg-gray-700' : ''}">${icon(pg.id, 'flex-shrink-0 w-6 h-6 text-gray-500 transition duration-75 group-hover:text-gray-900 dark:text-gray-400 dark:group-hover:text-white')}<span class="flex-1 ml-3 whitespace-nowrap">${esc(pg.title)}</span></a></li>`;
  }).join('');
  return `<aside id="sidebar" class="fixed top-0 left-0 z-20 flex flex-col flex-shrink-0 pt-16 w-64 h-full transition-transform -translate-x-full lg:translate-x-0" aria-label="Sidebar">
  <div class="flex relative flex-col flex-1 pt-0 min-h-0 bg-white border-r border-gray-200 dark:bg-gray-800 dark:border-gray-700">
    <div class="flex overflow-y-auto flex-col flex-1 pt-5 pb-4">
      <div class="flex-1 px-3 space-y-1 bg-white divide-y divide-gray-200 dark:bg-gray-800 dark:divide-gray-700">
        <ul class="pb-2 space-y-2">${items}</ul>
        <div class="pt-2 space-y-2">
          <a href="${REPO_URL}" class="flex items-center p-2 text-base font-normal text-gray-900 rounded-lg transition duration-75 hover:bg-gray-100 group dark:text-gray-200 dark:hover:bg-gray-700">${icon('link', 'flex-shrink-0 w-6 h-6 text-gray-500 dark:text-gray-400')}<span class="ml-3">Source on GitHub</span></a>
          <a href="data/homenet.json" class="flex items-center p-2 text-base font-normal text-gray-900 rounded-lg transition duration-75 hover:bg-gray-100 group dark:text-gray-200 dark:hover:bg-gray-700">${icon('link', 'flex-shrink-0 w-6 h-6 text-gray-500 dark:text-gray-400')}<span class="ml-3">The data (JSON)</span></a>
        </div>
      </div>
    </div>
  </div>
</aside>`;
}

function navbar() {
  return `<nav class="fixed z-30 w-full bg-white border-b border-gray-200 dark:bg-gray-800 dark:border-gray-700">
  <div class="py-3 px-3 lg:px-5 lg:pl-3"><div class="flex justify-between items-center">
    <div class="flex justify-start items-center">
      <button id="toggleSidebarMobile" type="button" data-drawer-target="sidebar" data-drawer-toggle="sidebar" aria-controls="sidebar" class="p-2 mr-2 text-gray-600 rounded cursor-pointer lg:hidden hover:text-gray-900 hover:bg-gray-100 focus:bg-gray-100 dark:focus:bg-gray-700 focus:ring-2 focus:ring-gray-100 dark:focus:ring-gray-700 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-white"><span class="sr-only">Open the menu</span><svg class="w-6 h-6" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true"><path fill-rule="evenodd" d="M3 5a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zM3 10a1 1 0 011-1h6a1 1 0 110 2H4a1 1 0 01-1-1zM3 15a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z" clip-rule="evenodd"></path></svg></button>
      <a href="index.html" class="flex mr-14 items-center"><span class="inline-flex justify-center items-center mr-3 w-8 h-8 rounded-lg bg-primary-700 text-white font-bold">h</span><span class="self-center text-2xl font-semibold whitespace-nowrap dark:text-white">homenet</span></a>
    </div>
    <div class="flex items-center">
      <a href="${REPO_URL}" class="hidden sm:inline-flex p-2 text-sm font-medium text-gray-500 rounded-lg hover:text-gray-900 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-gray-700">GitHub</a>
      <button id="theme-toggle" type="button" data-tooltip-target="tooltip-theme" class="text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 focus:outline-none focus:ring-4 focus:ring-gray-200 dark:focus:ring-gray-700 rounded-lg text-sm p-2.5" aria-label="Toggle dark mode">
        <svg id="theme-toggle-dark-icon" class="hidden w-5 h-5" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true"><path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z"></path></svg>
        <svg id="theme-toggle-light-icon" class="hidden w-5 h-5" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z"></path></svg>
      </button>
      <div id="tooltip-theme" role="tooltip" class="inline-block absolute invisible z-50 py-2 px-3 text-sm font-medium text-white bg-gray-900 rounded-lg shadow-sm opacity-0 transition-opacity duration-300 tooltip dark:bg-gray-700">Toggle dark mode<div class="tooltip-arrow" data-popper-arrow></div></div>
    </div>
  </div></div>
</nav>`;
}

function header(pg) {
  const crumb = pg.id === 'overview' ? '' : `<li><div class="flex items-center">${icon('chevron', 'w-6 h-6 text-gray-400')}<span class="ml-1 text-sm font-medium text-gray-400 md:ml-2 dark:text-gray-500" aria-current="page">${esc(pg.title)}</span></div></li>`;
  return `<div class="p-4 bg-white block sm:flex items-center justify-between border-b border-gray-200 lg:mt-1.5 dark:bg-gray-800 dark:border-gray-700"><div class="mb-1 w-full">
  <nav class="flex mb-5" aria-label="Breadcrumb"><ol class="inline-flex items-center space-x-1 md:space-x-2">
    <li class="inline-flex items-center"><a href="index.html" class="inline-flex items-center text-gray-700 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white">${icon('overview', 'w-5 h-5 mr-2.5')}homenet</a></li>${crumb}
  </ol></nav>
  <h1 class="text-xl font-semibold text-gray-900 sm:text-2xl dark:text-white">${esc(pg.title)}</h1>
  <p class="mt-2 text-base text-gray-500 dark:text-gray-400">${esc(pg.lead)}</p>
</div></div>`;
}

export function shell(pg, body, { built }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(pg.title)} · homenet</title>
<meta name="description" content="${esc(pg.lead)}">
<script>if (localStorage.getItem('color-theme') === 'dark' || (!('color-theme' in localStorage) && matchMedia('(prefers-color-scheme: dark)').matches)) { document.documentElement.classList.add('dark'); } else { document.documentElement.classList.remove('dark'); }</script>
<link rel="stylesheet" href="css/site.css">
<script type="importmap">${JSON.stringify({ imports: {
    echarts: './vendor/echarts.mjs',
    cytoscape: './vendor/cytoscape.mjs',
    p5: './vendor/p5.mjs',
    mermaid: './vendor/mermaid.mjs',
    marked: './vendor/marked.mjs',
    flowbite: './vendor/flowbite.mjs',
  } })}</script>
<script type="module" src="js/client/app.mjs"></script>
</head>
<body class="bg-gray-50 dark:bg-gray-800" data-page="${pg.id}">
${navbar()}
<div class="flex overflow-hidden pt-16 bg-gray-50 dark:bg-gray-900">
${sidebar(pg.id)}
<div id="main-content" class="overflow-y-auto relative w-full h-full bg-gray-50 lg:ml-64 dark:bg-gray-900">
<main>
${header(pg)}
<div class="px-4 pt-6 space-y-4">
${body}
</div>
</main>
<footer class="p-4 my-6 mx-4 bg-white rounded-lg shadow md:flex md:items-center md:justify-between md:p-6 xl:p-8 dark:bg-gray-800">
  <p class="mb-4 text-sm text-center text-gray-500 dark:text-gray-400 md:mb-0">Derived from <a class="text-primary-700 hover:underline dark:text-primary-500" href="data/homenet.json">public/homenet.json</a> (${esc(built.schema)}), built from commit <code data-commit>${esc(built.commit)}</code>. MIT licence.</p>
  <a href="${REPO_URL}" class="text-sm text-primary-700 hover:underline dark:text-primary-500">${REPO_URL.replace('https://', '')}</a>
</footer>
</div>
</div>
<div id="frame-backdrop" class="hidden fixed inset-0 z-40 bg-gray-900/50 dark:bg-gray-900/80"></div>
</body>
</html>
`;
}

// ---------- page bodies ----------

export function overview(data) {
  const s = summary(data);
  const links = PAGES.filter((pg) => pg.id !== 'overview').map((pg) => card(
    `<p class="mb-4 text-base text-gray-500 dark:text-gray-400">${esc(pg.lead)}</p><a href="${pg.file}" class="inline-flex items-center p-2 text-sm font-medium rounded-lg text-primary-700 hover:bg-gray-100 dark:text-primary-500 dark:hover:bg-gray-700">Open ${esc(pg.title)} ${icon('chevron', 'ml-1 w-4 h-4')}</a>`,
    { title: pg.title },
  ));
  const culture = [
    ['One source of truth', 'Every machine is described once, in a private inventory. Configs, diagrams, this site and its README are generated from it; nothing is typed twice.'],
    ['One name per machine', `Every machine has one name under <code>${esc(data.dns.zone)}</code> that works at home and away.`],
    ['Measured, not remembered', 'A check compares the inventory with the live network and fails on any difference.'],
    ['Consensus first', 'A change starts as a written decision, reviewed by independent models and by the other sessions that run on the same machines.'],
    ['Every script tested', 'Generators and gates run with full line coverage, in CI, on every change.'],
    ['Safe on headless machines', 'A network change on a machine without a screen carries an automatic revert, so a mistake cannot lock it out.'],
    ['Nothing private published', 'This site shows pseudonyms and design only: no addresses, no real names. A leak gate refuses anything else.'],
  ].map(([t, d]) => `<li class="flex gap-3"><span class="mt-1 w-2 h-2 rounded-full bg-primary-600 flex-shrink-0"></span><div><span class="font-semibold text-gray-900 dark:text-white">${t}.</span> <span class="text-gray-500 dark:text-gray-400">${d}</span></div></li>`).join('');
  return [
    card(`${p(`homenet is a small home network kept as code. It has ${plural(s.hosts, 'machine')} (${countBy(data.hosts, 'role').map((r) => `${r.value} ${esc(r.key)}`).join(', ')}), joined by ${plural(s.links, 'link')} of ${plural(s.kinds, 'kind')}: cables, Wi-Fi and an encrypted Tailscale tunnel that lets the laptops reach home from anywhere.`)}
${p(`${plural(s.resolvers, 'server')} (${data.dns.resolvers.map(esc).join(' and ')}) answer DNS for the whole network, so every machine has one stable name. The first also collects metrics and raises alerts; the second watches it. Every change is written down, reviewed and tested before it touches a machine.`)}
${p('Everything on this site, every number and every picture, is computed from one public file, <a class="text-primary-700 hover:underline dark:text-primary-500" href="data/homenet.json">homenet.json</a>, which the private repository exports with real names replaced by pseudonyms.')}`, { title: 'A home network, kept as code' }),
    grid('md:grid-cols-2 xl:grid-cols-4', [
      stat(s.hosts, 'machines', 'network.html'),
      stat(s.links, 'links', 'network.html'),
      stat(s.resolvers, 'DNS resolvers', 'dns.html'),
      stat(s.agents, 'machines with a metrics agent', 'observability.html'),
      stat(s.tailnet, 'machines on the tailnet', 'network.html'),
      stat(s.probes, 'external probes', 'observability.html'),
      stat(s.adrs, 'architecture decisions', 'decisions.html'),
      stat(s.resolutions, 'binding resolutions', 'decisions.html'),
    ]),
    card(mermaid(topology(data)), { title: 'The whole network at a glance', subtitle: 'Drawn from links[]; the interactive version is on the Network page.' }),
    positioning(data).statement
      ? card(`${p(esc(positioning(data).statement))}<a href="compare.html" class="inline-flex items-center p-2 text-sm font-medium rounded-lg text-primary-700 hover:bg-gray-100 dark:text-primary-500 dark:hover:bg-gray-700">How it compares ${icon('chevron', 'ml-1 w-4 h-4')}</a>`, { title: 'What it is, and what it is not', id: 'positioning-statement' })
      : '',
    card(`<ul class="space-y-3">${culture}</ul>`, { title: 'The culture' }),
    grid('md:grid-cols-2 xl:grid-cols-3', links),
  ].join('\n');
}

export function network(data) {
  const kinds = linkKinds(data);
  const controls = `<div id="kind-filter" class="flex flex-wrap gap-3" role="group" aria-label="Link kinds">${kinds.map((k) => checkbox('kind', k.kind, `${k.kind} (${k.links})`)).join('')}</div>
${select('layout', 'Layout', [['breadthfirst', 'tree'], ['concentric', 'rings'], ['cose', 'physics']], { value: 'breadthfirst' })}`;
  const rows = data.hosts.map((h) => [
    `<a href="network.html?node=${encodeURIComponent(h.name)}" class="font-semibold text-primary-700 hover:underline dark:text-primary-500" data-host-link="${esc(h.name)}">${esc(h.name)}</a>`,
    esc(h.role), esc(h.os), esc(h.arch || '-'), esc(h.attachment),
    h.tailnet ? badge('yes', 'green') : badge('no'),
    h.dns_resolver ? badge('resolver', 'primary') : '',
    (h.services || []).map((x) => `<span data-service="${esc(x)}">${badge(x, 'primary')}</span>`).join(' '),
    neighbours(data, h.name).map((n) => esc(n.name)).join(', '),
  ]);
  const legend = kinds.map((k) => `<li><span class="font-semibold text-gray-900 dark:text-white">${esc(k.kind)}</span>: ${esc(k.text)}, routing cost ${k.cost}, ${plural(k.links, 'link')}</li>`).join('');
  return [
    frame('topology', 'Topology', '', { controls, label: `Network graph of ${nodes(data).length} nodes and ${data.links.length} links`, height: 'h-[32rem]' }),
    `<div id="node-panel" class="hidden" aria-live="polite"></div>`,
    routesCard(data),
    card(`<ul class="space-y-1 text-gray-500 dark:text-gray-400">${legend}</ul>${p('<br>Click a machine to see its links and the services it runs (each one is probed by the monitoring). Untick a kind to hide those links. The view is kept in the address, so you can share it. Maximize the graph and press Escape to come back.')}`, { title: 'How to read it' }),
    card(table(['Machine', 'Role', 'OS', 'Arch', 'Attached by', 'Tailnet', 'DNS', 'Services', 'Neighbours'], rows, { id: 'host-table' }), { title: 'Machines' }),
  ].join('\n');
}

export function routesCard(data) {
  const g = algoglyphPaths(data);
  if (!g.routes.length) return '';
  const link = `<a class="text-primary-700 hover:underline dark:text-primary-500" href="${ALGOGLYPH_URL}">algoglyph</a>`;
  const controls = `<div class="flex flex-wrap gap-3 items-center mb-4">${select('route-from', 'From', [['', 'choose a machine'], ...g.from.map((x) => [x, x])], { value: '' })}
${select('route-to', 'To', g.to.map((x) => [x, x]), { value: g.to[0] })}</div>`;
  return card(`${p(`${plural(g.routes.length, 'shortest path')} from every machine to ${g.to.map((x) => `<code>${esc(x)}</code>`).join(', ')}, computed by ${link}${g.version ? ` ${esc(g.version)}` : ''} (Dijkstra over the link costs, called as a tool over MCP when the data is exported). Pick a machine: its path lights up on the topology above, and every other node and link fades.`)}
${controls}<div id="route-result" aria-live="polite">${alert('No path chosen.')}</div>`, { title: 'Shortest paths, computed by algoglyph' });
}

export function dns(data) {
  const hosts = data.hosts.map((h) => h.name);
  const resolvers = data.dns.resolvers;
  const controls = `${select('dns-client', 'Client', hosts, { value: data.hosts.find((h) => h.attachment === 'tailnet').name })}
${select('dns-target', 'Asks for', hosts, { value: resolvers[0] })}
<div class="flex gap-3" role="group" aria-label="Resolvers down">${resolvers.map((r) => checkbox('down', r, `${r} down`, false)).join('')}</div>`;
  return [
    card(`${p(`Every machine has a name under <code>${esc(data.dns.zone)}</code>, the zone reserved for home networks. Two resolvers (${resolvers.map(esc).join(' and ')}) run Unbound and answer for it; everything else is forwarded to ${data.dns.upstream.map(esc).join(' and ')} over encrypted DNS.`)}
${p(`The same name has two answers. At home a machine gets the <em>LAN</em> address; away, over Tailscale, it gets the <em>tailnet</em> address. This is called split-horizon DNS: the resolver has ${plural(data.dns.views.length, 'view')} (${data.dns.views.map(esc).join(', ')}) and picks one by where the question comes from.`)}`, { title: 'One name, two answers' }),
    frame('dns-sim', 'Split-horizon simulator', '', { controls, label: 'Animation of a DNS question and its answer', height: 'h-[24rem]' }),
    `<div id="dns-answer" aria-live="polite">${alert('Pick a client and a name; the answer appears here.')}</div>`,
    card(mermaid(dnsSequence(data)), { title: 'The conversation, step by step' }),
  ].join('\n');
}

export function observabilityPage(data) {
  const s = summary(data);
  const groupBy = select('group-by', 'Group by', [['role', 'role'], ['os', 'OS family'], ['arch', 'architecture'], ['attachment', 'attachment']], { value: 'role' });
  return [
    card(`${p(`One server collects metrics from ${plural(s.agents, 'agent')} and ${plural(s.probes, 'probe')}, keeps them in Prometheus, rolls them up hourly into TimescaleDB for reports, and draws them in Grafana. Alerts go to a phone through ntfy, a push service that does not depend on the home network.`)}
${p(`Only some machines may wake someone up: roles ${data.monitoring.page_roles.map((r) => `<code>${esc(r)}</code>`).join(', ')} page, workstations never do. A second machine watches the first, and the alert pipeline itself, so silence never means "all good" by accident.`)}`, { title: 'Measured, stored, alerted' }),
    frame('pipeline', 'The pipeline: break a part and see who finds out', '', {
      controls: select('break', 'Break', [['', 'nothing'], ...pipeline(data).nodes.map((x) => [x.id, x.label]), ...[...new Set(pipeline(data).nodes.map((x) => x.host))].filter((h) => data.hosts.some((x) => x.name === h)).map((h) => [h, `the whole ${h} machine`])], { value: '' }),
      label: 'Graph of the monitoring pipeline; a chosen failure greys out what goes silent',
      height: 'h-[26rem]',
    }),
    `<div id="pipeline-result" aria-live="polite">${alert('Click a part to read what it does, or break one to see what goes silent and who still finds out.')}</div>`,
    `<div id="pipeline-panel" class="hidden" aria-live="polite"></div>`,
    card(mermaid(observabilityFlow(data)), { title: 'The same pipeline as a diagram' }),
    alertsSection(data),
    grid('xl:grid-cols-2', [
      frame('chart-hosts', 'Machines by group', '', { controls: groupBy, label: 'Bar chart of machines by the chosen grouping', height: 'h-80' }),
      frame('chart-os', 'Operating systems and architectures', '', { label: 'Sunburst of OS families and CPU architectures', height: 'h-80' }),
      frame('chart-coverage', 'Agent and paging coverage by role', '', { label: 'Bars of machines, agents and paging machines per role', height: 'h-80' }),
      frame('chart-probes', 'External probes by kind', '', { label: 'Bar chart of blackbox probes by kind', height: 'h-80' }),
    ]),
  ].join('\n');
}

const SEVERITY_TONE = { page: 'red', warning: 'yellow', info: 'primary' };
const SEVERITY_TEXT = {
  page: 'wakes the owner: a push to the phone, now',
  warning: 'a push without urgency; looked at the same day',
  info: 'recorded and shown on dashboards; never a push',
};

export function alertsSection(data) {
  const a = alertRules(data);
  if (!a.rules.length) return '';
  const count = (sev) => a.rules.filter((r) => r.severity === sev).length;
  const legend = a.severities.map((sev) => `<li>${badge(sev, SEVERITY_TONE[sev] || 'gray')} ${plural(count(sev), 'rule')}: ${esc(SEVERITY_TEXT[sev] || 'no notification')}</li>`).join('');
  return [
    card(`${p(`Prometheus evaluates ${plural(a.rules.length, 'alert rule')} in ${plural(a.groups.length, 'group')}. The severity decides who hears about it; the text that reaches the phone is the short summary below, where ‹machine› is the machine's public name and nothing else is added. A bar in the chart filters the table to its severity.`)}<ul class="space-y-2 text-sm text-gray-500 dark:text-gray-400" id="severity-legend">${legend}</ul>`, { title: 'What raises an alarm' }),
    grid('xl:grid-cols-2', [
      frame('chart-alerts', 'Alert rules by group and severity', '', { label: 'Stacked bars of alert rules per group, by severity', height: 'h-80' }),
      card(`<div class="flex justify-end mb-3">${select('severity', 'Severity', [['', 'all'], ...a.severities.map((x) => [x, x])], { value: '' })}</div>${table(['Rule', 'Group', 'Severity', 'Summary'], a.rules.map((r) => [`<code>${esc(r.alert)}</code>`, esc(r.group), badge(r.severity, SEVERITY_TONE[r.severity] || 'gray'), `<span class="block min-w-[14rem] whitespace-normal">${esc(r.text)}</span>`]), { id: 'alerts-table', rowAttrs: a.rules.map((r) => `data-severity="${esc(r.severity)}"`) })}`, { title: 'The rules' }),
    ]),
  ].join('\n');
}

export function decisions(data, renderMarkdown) {
  const md = decisionsMarkdown(data);
  return [
    card(`${p('Nothing changes on the network without a written decision. Each decision (an ADR, architecture decision record) is reviewed by independent language models and by the other sessions that run services on the same machines. Their verdicts become numbered resolutions that bind the implementation.')}`, { title: 'How decisions are made' }),
    card(mermaid(reviewLoop()), { title: 'The review loop' }),
    grid('xl:grid-cols-2', [
      card(`<div id="decisions-md" class="prose-homenet" data-markdown>${renderMarkdown(md)}</div>`, { title: 'Decisions and rounds' }),
      frame('chart-verdicts', 'Verdicts per round', '', { label: 'Stacked bars of verdicts by consensus round', height: 'h-80' }),
    ]),
    `<pre hidden id="decisions-source">${esc(md)}</pre>`,
  ].join('\n');
}

export function tooling(data) {
  const names = nodes(data).map((n) => n.name);
  const from = data.hosts.filter((h) => h.attachment === 'tailnet').map((h) => h.name).pop() || names[0];
  const to = data.hosts.find((h) => !h.tailnet && h.role === 'nas')?.name || names[names.length - 1];
  const best = shortestPath(data, from, to);
  const choke = chokepoints(data, from, to);
  const controls = `${select('route-from', 'From', names, { value: from })}${select('route-to', 'To', names, { value: to })}
<div class="flex flex-wrap gap-3" role="group" aria-label="Allowed link kinds">${linkKinds(data).map((k) => checkbox('route-kind', k.kind, k.kind)).join('')}</div>`;
  return [
    card(`${p('Three tools shape how homenet changes. <a class="text-primary-700 hover:underline dark:text-primary-500" href="https://majordomus.dev">Majordomus</a> supervises the repository: its rules and gates refuse a change that is untested, stale or unsafe, and its task lifecycle makes every piece of work prove itself before it counts as done. <a class="text-primary-700 hover:underline dark:text-primary-500" href="https://korczis.github.io/algoglyph/">algoglyph</a> is a collection of algorithms with typed tools; homenet feeds it the topology and asks for shortest paths. The review loop turns every decision into a reviewed, binding plan.')}`, { title: 'Three tools' }),
    card(mermaid(toolingFlow()), { title: 'How they fit together' }),
    frame('route', 'Route finder (Dijkstra, as algoglyph runs it)', '', { controls, label: 'Graph with the cheapest route between two nodes highlighted', height: 'h-[26rem]' }),
    `<div id="route-result" aria-live="polite">${alert(`From <b>${esc(from)}</b> to <b>${esc(to)}</b>: ${best ? `${best.path.map(esc).join(' → ')}, cost ${best.cost}, ${best.expansions} expansions.` : 'no route.'}${choke.length ? ` Single points of failure on the way: <b>${choke.map(esc).join(', ')}</b>.` : ''}`, choke.length ? 'yellow' : 'primary')}</div>`,
    card(p(`Edge costs come from the link kind: ${linkKinds(data).map((k) => `${esc(k.kind)} ${k.cost}`).join(', ')}. A cheaper link is preferred. A <em>single point of failure</em> is a node whose loss leaves no route at all; finding one is what made the project add a second subnet router.`), { title: 'Why shortest paths matter here' }),
  ].join('\n');
}

const STATUS_TONE = { done: 'green', proven: 'yellow', partly: 'yellow', kept: 'primary', open: 'gray' };
const voiceBadges = (voices) => voices.map((v) => badge(v.split(' (')[0], 'primary')).join('');

export function compare(data) {
  const c = positioning(data);
  if (!c.statement) return alert('No positioning is published yet: the export has no positioning section.', 'yellow');
  const controls = select('category', 'Category', [['', 'all'], ...c.categories.map((k) => [k.key, k.key])], { value: '' });
  const market = table(['Tool', 'Category', 'What it does better than homenet', 'Raised by'],
    c.market.map((m) => [`<b>${esc(m.tool)}</b>`, esc(m.category), `<span class="block min-w-[16rem] whitespace-normal">${esc(m.better)}</span>`, voiceBadges(m.voices)]),
    { id: 'market-table', rowAttrs: c.market.map((m) => `data-category="${esc(m.category)}"`) });
  const item = (title, text, voices) => `<li class="mb-3"><p class="text-gray-900 dark:text-white">${title ? `<b>${esc(title)}.</b> ` : ''}${esc(text)}</p><div class="mt-1">${voiceBadges(voices)}</div></li>`;
  return [
    card(`${p(esc(c.statement))}${p(`This page is consensus round ${c.round}: two independent language-model reviews of the public export (the voices are named on every row), plus the peer sessions that run services on the same machines. homenet keeps what both reviews said it does not do, in the reviewers' own terms.`)}`, { title: 'In one paragraph', id: 'positioning-statement' }),
    grid('xl:grid-cols-2', [
      frame('chart-market', 'Tools that solve parts of the same problem', '', { controls, label: `Bar chart of ${c.market.length} tools by category`, height: 'h-80' }),
      card(market, { title: 'The market, tool by tool', subtitle: 'A bar or the select filters the table.' }),
    ]),
    grid('xl:grid-cols-2', [
      card(`<ul id="advantages">${c.advantages.map((a) => item(a.title, a.text, a.voices)).join('')}</ul>`, { title: 'What is distinctive', subtitle: 'Points both reviewers made.' }),
      card(`<ul id="not-claims">${c.notClaims.map((n) => item('', n.text, n.voices)).join('')}</ul>`, { title: 'What homenet does not claim', subtitle: 'Claims that would not survive scrutiny.' }),
    ]),
    card(table(['#', 'Point', 'Raised by', 'Status', 'Resolution'],
      c.resolutions.map((r) => [`<code>${esc(r.id)}</code>`, `<span class="block min-w-[14rem] whitespace-normal">${esc(r.point)}</span>`, `<span class="block min-w-[8rem] whitespace-normal">${esc(r.voices)}</span>`, badge(r.status, STATUS_TONE[r.status] || 'gray'), `<span class="block min-w-[16rem] whitespace-normal">${esc(r.resolution)}</span>`]),
      { id: 'resolutions-table' }), { title: `Round ${c.round}: what was agreed and done`, subtitle: esc(c.statuses.map((x) => `${x.value} ${x.key}`).join(', ')) }),
  ].join('\n');
}

export function ecosystem(eco) {
  const repoCards = eco.repos.map((r) => card(`
<p class="mb-3 text-sm text-gray-500 dark:text-gray-400">${esc(r.description || 'No description.')}</p>
<div class="mb-3">${r.language ? badge(r.language, 'primary') : ''}${r.supervised ? badge('Majordomus', 'green') : ''}${badge(r.host)}</div>
<div class="flex flex-wrap gap-3 text-sm"><a class="text-primary-700 hover:underline dark:text-primary-500" href="${esc(r.url)}">source</a>${r.pages ? `<a class="text-primary-700 hover:underline dark:text-primary-500" href="${esc(r.pages)}">site</a>` : ''}</div>`,
  { title: r.name, id: `repo-${r.name.replace(/[^A-Za-z0-9-]/g, '-')}` }));
  const kinds = countBy(eco.relations, 'kind');
  const controls = `<div id="relation-filter" class="flex flex-wrap gap-3" role="group" aria-label="Relation kinds">${kinds.map((k) => checkbox('relation', k.key, `${k.key} (${k.value})`)).join('')}</div>`;
  return [
    card(p(`homenet is one of ${plural(eco.totals.public_active, 'public, active repository', 'public, active repositories')} of its owner (${eco.totals.github} on GitHub, ${eco.totals.gitlab} on GitLab, forks and archives left out). ${plural(eco.totals.supervised, 'repository is', 'repositories are')} supervised by Majordomus, detected from each one's own <code>.ai/manifest.yaml</code>. The graph shows those and the relations a person reviewed; it is refreshed from the public APIs every day.`), { title: 'Where homenet sits' }),
    frame('eco-graph', 'Related projects', '', { controls, label: `Graph of ${eco.repos.length} related repositories around homenet`, height: 'h-[32rem]' }),
    frame('chart-languages', 'Primary languages of the public GitHub repositories', '', { label: 'Bar chart of primary languages of the public GitHub repositories', height: 'h-80' }),
    grid('md:grid-cols-2 xl:grid-cols-3', repoCards),
  ].join('\n');
}

export function install(data, script) {
  const steps = installSteps(script, data);
  const owners = steps.filter((st) => st.who === 'owner').length;
  const [core] = data.dns.resolvers;
  const stepper = `<ol class="relative border-l border-gray-200 dark:border-gray-700 ml-3">${steps.map((st, i) => `<li class="mb-6 ml-6" data-step="${i + 1}"><span class="flex absolute -left-3 justify-center items-center w-6 h-6 rounded-full ring-8 ring-white dark:ring-gray-800 ${st.who === 'owner' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300' : 'bg-primary-100 text-primary-800 dark:bg-primary-900 dark:text-primary-300'} text-xs font-bold">${i + 1}</span><h4 class="font-semibold text-gray-900 dark:text-white">${esc(st.title)}</h4><p class="text-sm text-gray-500 dark:text-gray-400">${st.who === 'owner' ? 'done by the owner, after the script' : 'done by the script'}</p></li>`).join('')}</ol>`;
  const source = script
    ? card(`<pre id="install-source" class="overflow-x-auto p-4 text-sm rounded-lg bg-gray-50 dark:bg-gray-900 sh-code"><code>${highlightShell(script)}</code></pre>`, { title: 'The installer, line by line', subtitle: `Served as <a class="text-primary-700 hover:underline dark:text-primary-500" href="install.sh">install.sh</a>; read it before you run it.` })
    : alert('The installer script is not published yet. This page shows it as soon as public/install.sh exists; the steps below are the design it follows.', 'yellow');
  return [
    card(`${p(`A machine joins homenet in ${plural(steps.length, 'step')}. The script does ${plural(steps.filter((st) => st.who === 'script').length, 'step')} on the machine itself; ${owners === 1 ? 'the last is the owner\'s' : `the last ${owners} are the owner's`}, because a machine is only part of the network once the inventory describes it. Every step checks first and skips what is already done, so the line is safe to run again.`)}
<div class="flex flex-wrap gap-2 items-center"><code id="install-cmd" class="block flex-1 p-3 text-sm rounded-lg bg-gray-100 dark:bg-gray-700 overflow-x-auto whitespace-nowrap">${esc(INSTALL)}</code><button type="button" id="install-copy" class="inline-flex items-center py-2 px-3 text-sm font-medium text-white rounded-lg bg-primary-700 hover:bg-primary-800 focus:ring-4 focus:ring-primary-300 dark:bg-primary-600 dark:hover:bg-primary-700 dark:focus:ring-primary-800">Copy</button></div>`, { title: 'Join with one line' }),
    grid('xl:grid-cols-2', [
      card(stepper, { title: 'The steps' }),
      card(mermaid(installFlow(steps)), { title: 'The same steps as a flow' }),
    ]),
    source,
    card(`${p(`The ${esc(core)} server also hosts the shared <a class="text-primary-700 hover:underline dark:text-primary-500" href="https://majordomus.dev">Majordomus</a> mesh hub. It is reachable only over the tailnet, never from the internet.`)}
<ul class="space-y-2 text-gray-500 dark:text-gray-400 list-disc ml-5" id="hub-gets">
<li><b class="text-gray-900 dark:text-white">A place on the board.</b> Every agent session on the machine announces what it works on, so sessions on different machines do not collide.</li>
<li><b class="text-gray-900 dark:text-white">Work that follows you.</b> Handovers and decisions are published to the hub, so a task started on one machine continues on another.</li>
<li><b class="text-gray-900 dark:text-white">Reviews by peers.</b> A change can ask the sessions that own a service for their verdict before it lands.</li>
<li><b class="text-gray-900 dark:text-white">Heavy work elsewhere.</b> A long build can be offloaded to a bigger machine on the mesh.</li>
<li><b class="text-gray-900 dark:text-white">The same rules everywhere.</b> Every supervised repository carries the same rules and gates, wherever it is checked out.</li>
</ul>`, { title: 'Majordomus hosting' }),
  ].join('\n');
}

export function bodies(data, eco, renderMarkdown, script = null) {
  return {
    overview: overview(data),
    network: network(data),
    dns: dns(data),
    observability: observabilityPage(data),
    decisions: decisions(data, renderMarkdown),
    tooling: tooling(data),
    compare: compare(data),
    ecosystem: ecosystem(eco),
    install: install(data, script),
  };
}

export { KIND_TEXT, ROLE_TEXT };
