// Every entity of the public data gets its own route, its own page and its own link, all derived:
// the route table, the breadcrumbs, the search index, the sidebar counts and every cross-link
// come from here, never from a typed list. Shared by the build (Node) and the browser.
//
// An entity page is a list of sections; each section is a data-driven component spec
// ({ component, title, ...props }) that components/sections/ renders (server components for
// facts, stats, badges and actions; client components that mount ECharts for ego, hops and
// bars; a client table with search and sort). A kind declares how to find its entities, how to
// name them and which sections its page is made of.
//
// Text inside a spec is inline content, never HTML: a string, an array of inline content, or one
// of the nodes below, rendered by components/sections/Rich.tsx (and flattened by plain()).
//   { link: href, text, entity?: 'kind:id' }   an anchor: an entity page, a page or a URL
//   { code: text } | { b: text }               code and bold
//   { badge: text, tone, severity? }           a Flowbite badge (tone: gray|primary|green|red|yellow)
//   { up: boolean, text }                      a measured state
import {
  KIND_TEXT, ROLE_TEXT, neighbours, alertRules, alertsFor, algoglyphPaths, positioning, linkKinds, linkId,
  measuredOf, nodes, plural, watches, dnsAnswer, shortestPath,
} from './model.mjs';
// links.mjs imports this module too; the cycle is safe because neither reads the other at load.
import { pageHref } from './links.mjs';

// A name as a page name: lower case, runs of other characters as one dash; + and # are spelt
// out first, so that C++ and C# never share a page with C.
export const slug = (s) => String(s).toLowerCase().replace(/\+/g, ' plus ').replace(/#/g, ' sharp ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// The kinds, in sidebar order. `index` is the catalogue page listing every entity of the kind;
// `schema` is the schema.org type of an entity's page (its JSON-LD); `prefix` names its pages
// when it is not the kind (`docs-<slug>.html`).
export const KINDS = [
  { kind: 'host', schema: 'Thing', label: 'Machine', plural: 'Machines', labelCs: 'Stroj', pluralCs: 'Stroje', index: 'machines.html', icon: 'network', lead: 'Every machine of the network, each with its own page.', leadCs: 'Každý stroj sítě, každý s vlastní stránkou.' },
  { kind: 'link', schema: 'Thing', label: 'Link', plural: 'Links', labelCs: 'Spoj', pluralCs: 'Spoje', index: 'links.html', icon: 'network', lead: 'Every cable, Wi-Fi association and tailnet tunnel between two nodes.', leadCs: 'Každý kabel, Wi-Fi spojení a tailnet tunel mezi dvěma uzly.' },
  { kind: 'service', schema: 'Thing', label: 'Service', plural: 'Services', labelCs: 'Služba', pluralCs: 'Služby', index: 'services.html', icon: 'tooling', lead: 'What runs on the machines and in the monitoring stack.', leadCs: 'Co běží na strojích a v monitorovacím stacku.' },
  { kind: 'alert', schema: 'Thing', label: 'Alert rule', plural: 'Alert rules', labelCs: 'Alertovací pravidlo', pluralCs: 'Alertovací pravidla', index: 'alerts.html', icon: 'observability', lead: 'Every rule Prometheus evaluates, with who hears about it.', leadCs: 'Každé pravidlo, které Prometheus vyhodnocuje, a kdo se o něm dozví.' },
  { kind: 'probe', schema: 'Thing', label: 'Probe', plural: 'Blackbox probes', labelCs: 'Sonda', pluralCs: 'Blackbox sondy', index: 'probes.html', icon: 'observability', lead: 'Every check the blackbox exporter runs from outside a service (HTTP, TCP and DNS): what it reaches, what it expects and whether it pages.', leadCs: 'Každá kontrola, kterou blackbox exporter spouští zvenčí služby (HTTP, TCP a DNS): co dosáhne, co očekává a zda upozorní.' },
  { kind: 'watchdog', schema: 'Thing', label: 'Watchdog', plural: 'Watchdogs', labelCs: 'Hlídač', pluralCs: 'Hlídače', index: 'watchdogs.html', icon: 'observability', lead: 'The independent checks off the core that page by themselves when it, or its alert pipeline, goes silent.', leadCs: 'Nezávislé kontroly mimo jádro, které samy upozorní, když ono nebo jeho alertovací pipeline zmlkne.' },
  { kind: 'adr', schema: 'CreativeWork', label: 'Decision', plural: 'Decision records', labelCs: 'Rozhodnutí', pluralCs: 'Záznamy rozhodnutí', index: 'adrs.html', icon: 'decisions', lead: 'The architecture decisions, one page each.', leadCs: 'Architektonická rozhodnutí, každé na vlastní stránce.' },
  { kind: 'round', schema: 'Event', label: 'Consensus round', plural: 'Consensus rounds', labelCs: 'Kolo konsenzu', pluralCs: 'Kola konsenzu', index: 'rounds.html', icon: 'decisions', lead: 'The review rounds and the voices in each.', leadCs: 'Kola revizí a hlasy v každém.' },
  { kind: 'tool', schema: 'SoftwareApplication', label: 'Tool', plural: 'Tools compared', labelCs: 'Nástroj', pluralCs: 'Porovnané nástroje', index: 'tools.html', icon: 'compare', lead: 'The tools that solve parts of the same problem, and what each does better.', leadCs: 'Nástroje, které řeší části téhož problému, a v čem je každý lepší.' },
  { kind: 'repo', schema: 'SoftwareSourceCode', label: 'Repository', plural: 'Repositories', labelCs: 'Repozitář', pluralCs: 'Repozitáře', index: 'repos.html', icon: 'ecosystem', lead: 'The owner\'s related public projects.', leadCs: 'Související veřejné projekty vlastníka.' },
  { kind: 'role', schema: 'Thing', label: 'Role', plural: 'Roles', labelCs: 'Role', pluralCs: 'Role', index: 'roles.html', icon: 'overview', lead: 'What each kind of machine is for.', leadCs: 'K čemu je každý druh stroje.' },
  { kind: 'kind', schema: 'Thing', label: 'Link kind', plural: 'Link kinds', labelCs: 'Druh spoje', pluralCs: 'Druhy spojů', index: 'link-kinds.html', icon: 'network', lead: 'How two nodes can be joined, and what each kind costs a route.', leadCs: 'Jak lze spojit dva uzly a co každý druh stojí cestu.' },
  { kind: 'port', schema: 'Thing', label: 'Open port', plural: 'Open ports', labelCs: 'Otevřený port', pluralCs: 'Otevřené porty', index: 'ports.html', icon: 'tooling', lead: 'Every TCP port nmap found open from the core, with the machines that answer on it.', leadCs: 'Každý TCP port, který nmap našel otevřený z jádra, se stroji, které na něm odpovídají.' },
  { kind: 'node', schema: 'Thing', label: 'Virtual node', plural: 'Virtual nodes', labelCs: 'Virtuální uzel', pluralCs: 'Virtuální uzly', index: 'virtual-nodes.html', icon: 'network', lead: 'The networks machines meet in: the internet and the tailnet.', leadCs: 'Sítě, ve kterých se stroje potkávají: internet a tailnet.' },
  { kind: 'dns-view', schema: 'Thing', label: 'DNS view', plural: 'DNS views', labelCs: 'Pohled DNS', pluralCs: 'Pohledy DNS', index: 'dns-views.html', icon: 'dns', lead: 'The answers of split-horizon DNS: which machines ask in each view, and what each name is answered with there.', leadCs: 'Odpovědi split-horizon DNS: které stroje se ptají v každém pohledu a čím je tam každé jméno zodpovězeno.' },
  { kind: 'term', schema: 'DefinedTerm', label: 'Term', plural: 'Glossary', labelCs: 'Termín', pluralCs: 'Slovník', index: 'glossary.html', icon: 'docs', lead: 'Every word homenet uses, defined in a sentence, with the pages that explain it and every page that mentions it.', leadCs: 'Každé slovo, které homenet používá, definované větou, se stránkami, které jej vysvětlují, a každou stránkou, která jej zmiňuje.' },
  { kind: 'rule', schema: 'CreativeWork', label: 'Rule', plural: 'Rules and principles', labelCs: 'Pravidlo', pluralCs: 'Pravidla a principy', index: 'rules.html', icon: 'decisions', lead: 'The rules every worker on the repository follows (this repository\'s, the owner\'s fleet pack and Majordomus\'s own): what each requires, and what it builds on.', leadCs: 'Pravidla, která dodržuje každý pracovník repozitáře (tohoto repozitáře, vlastníkova fleet packu a samotného Majordoma): co každé vyžaduje a na čem staví.' },
  { kind: 'recipe', schema: 'SoftwareSourceCode', label: 'Recipe', plural: 'Recipes', labelCs: 'Recept', pluralCs: 'Recepty', index: 'recipes.html', icon: 'tooling', lead: 'Every just recipe: the one way a person, CI and an agent run a step, with what it needs and what it calls.', leadCs: 'Každý recept just: jediný způsob, jak člověk, CI a agent spustí krok, s tím, co potřebuje a co volá.' },
  { kind: 'facet', schema: 'Thing', label: 'Facet', plural: 'Facets', labelCs: 'Faseta', pluralCs: 'Fasety', index: 'facets.html', icon: 'overview', lead: 'Every value that groups entities (a recipe group, a rule tag, a severity, an operating system, a language): each with its members, how they relate, what else they share and the words they use.', leadCs: 'Každá hodnota, která seskupuje entity (skupina receptů, štítek pravidla, závažnost, operační systém, jazyk): každá se svými členy, jak spolu souvisí, co dalšího sdílejí a slova, která používají.' },
  { kind: 'doc', prefix: 'docs', schema: 'TechArticle', label: 'Document', plural: 'Documents', labelCs: 'Dokument', pluralCs: 'Dokumenty', index: 'documents.html', icon: 'docs', lead: 'Every Markdown document the public repository publishes, rendered as a page.', leadCs: 'Každý Markdown dokument, který veřejný repozitář publikuje, vykreslený jako stránka.' },
];
export const KIND = Object.fromEntries(KINDS.map((k) => [k.kind, k]));

export const file = (kind, id) => `${(KIND[kind] && KIND[kind].prefix) || kind}-${slug(id)}.html`;
export const key = (kind, id) => `${kind}:${id}`;

// The facets: every categorical field that groups the entities of a kind. Each declaration is a
// field of the data, never a list of values: every value the data holds becomes an entity of the
// kind `facet` with its own page (one template, COMPOSE.facet), and every place that shows the
// value links to it (facetLink). `values` gives the values of one entity (a list: a rule has many
// tags); `from` says where the value comes from, on the facet's page.
export const FACETS = [
  { id: 'recipe-group', of: 'recipe', label: 'Recipe group', labelCs: 'Skupina receptů', from: 'the group the justfile gives the recipe', fromCs: 'skupina, kterou receptu dává justfile', values: (e) => [e.recipe.group] },
  { id: 'rule-source', of: 'rule', label: 'Rule source', labelCs: 'Zdroj pravidla', from: 'where the rule is declared: this repository, the owner\'s fleet pack or Majordomus itself', fromCs: 'kde je pravidlo deklarováno: tento repozitář, vlastníkův fleet pack nebo samotný Majordomus', values: (e) => [e.rule.source] },
  { id: 'rule-class', of: 'rule', label: 'Rule class', labelCs: 'Třída pravidla', from: 'the class of the rule: a blocking rule refuses the work, an advisory one warns', fromCs: 'třída pravidla: blokující pravidlo odmítne práci, doporučující varuje', values: (e) => [e.rule.class] },
  { id: 'rule-tag', of: 'rule', label: 'Rule tag', labelCs: 'Štítek pravidla', from: 'the tags of the rule', fromCs: 'štítky pravidla', values: (e) => e.rule.tags },
  { id: 'alert-group', of: 'alert', label: 'Alert group', labelCs: 'Skupina alertů', from: 'the Prometheus rule group the alert rule is evaluated in', fromCs: 'skupina pravidel Prometheus, ve které se alertovací pravidlo vyhodnocuje', values: (e) => [e.rule.group] },
  { id: 'severity', of: 'alert', label: 'Severity', labelCs: 'Závažnost', from: 'the severity label of the alert rule, which decides who hears it and how', fromCs: 'štítek závažnosti alertovacího pravidla, který rozhoduje, kdo se o něm dozví a jak', values: (e) => [e.rule.severity] },
  { id: 'probe-kind', of: 'probe', label: 'Probe kind', labelCs: 'Druh sondy', from: 'the blackbox exporter module the probe runs', fromCs: 'modul blackbox exporteru, který sonda spouští', values: (e) => [e.probe.kind] },
  { id: 'tool-category', of: 'tool', label: 'Tool category', labelCs: 'Kategorie nástroje', from: 'the category the review rounds put the tool in', fromCs: 'kategorie, do které nástroj zařadila kola revizí', values: (e) => [e.tool.category] },
  { id: 'language', of: 'repo', label: 'Language', labelCs: 'Jazyk', from: 'the main language of the repository, as its forge reports it', fromCs: 'hlavní jazyk repozitáře, jak jej uvádí jeho forge', values: (e) => [e.repo.language] },
  { id: 'topic', of: 'repo', label: 'Topic', labelCs: 'Téma', from: 'the topics of the repository on its forge', fromCs: 'témata repozitáře na jeho forge', values: (e) => e.repo.topics || [] },
  { id: 'forge', of: 'repo', label: 'Forge', labelCs: 'Forge', from: 'where the repository is hosted', fromCs: 'kde je repozitář hostován', values: (e) => [e.repo.host] },
  { id: 'os', of: 'host', label: 'Operating system', labelCs: 'Operační systém', from: 'the operating system the inventory declares for the machine', fromCs: 'operační systém, který inventář deklaruje pro stroj', values: (e) => [e.host.os] },
  { id: 'attachment', of: 'host', label: 'Attachment', labelCs: 'Připojení', from: 'how the inventory says the machine is attached to the network', fromCs: 'jak inventář říká, že je stroj připojen k síti', values: (e) => [e.host.attachment] },
  { id: 'arch', of: 'host', label: 'Architecture', labelCs: 'Architektura', from: 'the CPU architecture the inventory declares for the machine', fromCs: 'architektura CPU, kterou inventář deklaruje pro stroj', values: (e) => [e.host.arch] },
];
export const facetId = (family, value) => `${family}/${value}`;
// A noun in the plural: "recipe" -> "recipes", "repository" -> "repositories".
export const many = (w) => (/[^aeiou]y$/.test(w) ? `${w.slice(0, -1)}ies` : `${w}s`);

const SEVERITY_TEXT = {
  page: 'wakes the owner: a push to the phone, now',
  warning: 'a push without urgency; looked at the same day',
  info: 'recorded and shown on dashboards; never a push',
};
// The Czech of SEVERITY_TEXT, for the bilingual "Who hears" value on an alert page. SEVERITY_TEXT
// itself stays English for the JSON API, which carries one language.
export const SEVERITY_TEXT_CS = {
  page: 'probudí vlastníka: push na telefon, ihned',
  warning: 'push bez naléhavosti; prohlédnuto týž den',
  info: 'zaznamenáno a zobrazeno na dashboardech; nikdy push',
};
export const SEVERITY_TONE = { page: 'red', warning: 'yellow', info: 'primary' };

// Which kind a graph vertex is: a machine, or one of the two virtual nodes.
export function vertexKind(data, name) {
  return data.hosts.some((h) => h.name === name) ? 'host' : 'node';
}


// The section a document belongs to, for the documents' catalogue and the sidebar.
export const docSection = (path) => (path.startsWith('site/') ? 'The site and its code' : 'The public repository');

// What a document entity needs of a document (src/lib/docs.mjs): the build passes the rendered
// documents, the browser and the MCP server the index of data/docs.json; both give the same row.
export const docIndex = (docs) => docs.map(({ slug: s, path, title, description, audience }) => ({ slug: s, path, title, description, audience }));

const PROBE_TEXT = { http: 'An HTTP probe', tcp: 'A TCP probe', dns: 'A DNS probe' };
// Where a probe reaches: a machine, the monitoring stack's own machine, or a service elsewhere.
const probeTarget = (p) => (p.host ? p.host : p.local ? 'a service on the monitoring stack\'s own machine' : 'a service beyond this network');

// The machines that ask in a DNS view (the view model.mjs dnsAnswer picks by attachment).
export const viewClients = (data, view) => data.hosts.filter((h) => (h.attachment === 'tailnet' ? 'tailnet' : 'lan') === view).map((h) => h.name);
const VIEW_TEXT = {
  lan: 'What a machine at home is told: the LAN address of every machine on the home network, and the tailnet address of one that lives only on the tailnet.',
  tailnet: 'What a machine away from home is told over Tailscale: the tailnet address of every machine that has one, and the LAN address of the rest, reached through a subnet router.',
};

// Czech of the derived-lead vocabulary. The English strings above stay the SEO description;
// these author the Czech lead shown above it (bilingual doctrine, owner order 2026-12-26).
export const ROLE_TEXT_CS = {
  gateway: 'skříňka poskytovatele obrácená k internetu',
  'switch-ap': 'switch a Wi-Fi přístupový bod',
  server: 'stále zapnutý linuxový stroj',
  nas: 'síťové úložiště',
  workstation: 'počítač, u kterého někdo sedí',
};
const KIND_TEXT_CS = {
  wire: 'gigabitový kabel',
  'slow-wire': '100Mb kabel',
  wifi: 'Wi-Fi',
  tailnet: 'tunel Tailscale (WireGuard)',
};
const PROBE_TEXT_CS = { http: 'HTTP sonda', tcp: 'TCP sonda', dns: 'DNS sonda' };
const probeTargetCs = (p) => (p.host ? p.host : p.local ? 'služba na vlastním stroji monitoringu' : 'služba mimo tuto síť');
const VIEW_TEXT_CS = {
  lan: 'Co se dozví stroj doma: LAN adresu každého stroje v domácí síti a tailnet adresu toho, který žije jen na tailnetu.',
  tailnet: 'Co se dozví stroj mimo domov přes Tailscale: tailnet adresu každého stroje, který ji má, a LAN adresu zbytku, dosaženou přes subnet router.',
};
// Czech plural: n==1 -> one, 2..4 -> few, else -> many (e.g. pluralCs(2,'stroj','stroje','strojů')).
export const pluralCs = (n, one, few, many) => `${n} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`;

// Every entity, keyed by kind:id, with title, lead, parent crumb, facts, and its relations.
// `docs` are the public repository's documents (the rendered ones, or their index).
export function entities(data, eco, docs = []) {
  const out = new Map();
  const add = (kind, id, e) => out.set(key(kind, id), { kind, id, file: file(kind, id), ...e });
  const rules = alertRules(data).rules;
  const g = algoglyphPaths(data);
  const pos = positioning(data);
  const services = new Map();
  for (const h of data.hosts) for (const s of h.services || []) (services.get(s) || services.set(s, { hosts: [], stack: null }).get(s)).hosts.push(h.name);
  for (const s of (data.observability || {}).services || []) (services.get(s.name) || services.set(s.name, { hosts: [], stack: null }).get(s.name)).stack = s;

  for (const h of data.hosts) {
    add('host', h.name, {
      title: h.name,
      lead: `${ROLE_TEXT[h.role] || h.role}, ${h.os}${h.arch ? ` on ${h.arch}` : ''}, attached by ${h.attachment}.`,
      leadCs: `${ROLE_TEXT_CS[h.role] || h.role}, ${h.os}${h.arch ? ` na ${h.arch}` : ''}, připojeno přes ${h.attachment}.`,
      text: [h.role, h.os, h.arch, h.attachment, ...(h.services || [])].join(' '),
      host: h,
    });
  }
  for (const n of nodes(data).filter((x) => vertexKind(data, x.name) === 'node')) {
    add('node', n.name, { title: n.name, lead: n.name === 'tailnet' ? 'The encrypted Tailscale overlay: machines reach each other through it from anywhere.' : 'Everything beyond the ISP gateway.', leadCs: n.name === 'tailnet' ? 'Šifrovaná překryvná síť Tailscale: stroje se přes ni dosáhnou odkudkoli.' : 'Vše za bránou poskytovatele.', text: 'virtual node' });
  }
  for (const l of data.links) {
    add('link', linkId(l), { title: `${l.from} ↔ ${l.to}`, lead: `${KIND_TEXT[l.kind] || l.kind}, routing cost ${l.cost}.`, leadCs: `${KIND_TEXT_CS[l.kind] || l.kind}, cena cesty ${l.cost}.`, text: `${l.from} ${l.to} ${l.kind}`, link: l });
  }
  for (const k of linkKinds(data)) {
    add('kind', k.kind, { title: k.kind, lead: `${k.text}; routing cost ${k.cost}; ${plural(k.links, 'link')}.`, leadCs: `${KIND_TEXT_CS[k.kind] || k.kind}; cena cesty ${k.cost}; ${pluralCs(k.links, 'odkaz', 'odkazy', 'odkazů')}.`, text: k.text, linkKind: k });
  }
  for (const role of [...new Set(data.hosts.map((h) => h.role))].sort()) {
    add('role', role, { title: role, lead: `${ROLE_TEXT[role] || role}.`, leadCs: `${ROLE_TEXT_CS[role] || role}.`, text: ROLE_TEXT[role] || role, role });
  }
  for (const [name, s] of [...services].sort(([a], [b]) => a.localeCompare(b))) {
    add('service', name, {
      title: name,
      lead: s.stack ? `Part of the monitoring stack (image ${s.stack.image}, ${s.stack.version}).` : `Runs on ${s.hosts.join(', ')}.`,
      leadCs: s.stack ? `Součást monitorovacího stacku (image ${s.stack.image}, ${s.stack.version}).` : `Běží na ${s.hosts.join(', ')}.`,
      text: `${name} ${s.stack ? s.stack.image : ''}`,
      service: { name, ...s },
    });
  }
  for (const r of rules) {
    add('alert', r.alert, { title: r.alert, lead: r.text, text: `${r.group} ${r.severity} ${r.text}`, rule: r });
  }
  for (const p of (data.monitoring || {}).blackbox || []) {
    add('probe', p.name, {
      title: p.name,
      lead: `${PROBE_TEXT[p.kind] || `A ${p.kind} probe`} that expects ${p.check}, against ${probeTarget(p)}.`,
      leadCs: `${PROBE_TEXT_CS[p.kind] || `${p.kind} sonda`}, která očekává ${p.check}, proti ${probeTargetCs(p)}.`,
      text: `${p.kind} ${p.check} ${p.host || ''}`,
      probe: p,
    });
  }
  const obs = data.observability || {};
  const core = data.dns.resolvers[0];
  for (const w of obs.watchdog_details || (obs.watchdogs || []).map((h) => ({ host: h, runtime: '' }))) {
    add('watchdog', w.host, {
      title: `Watchdog on ${w.host}`,
      lead: `An independent check on ${w.host}${w.runtime ? ` (${w.runtime})` : ''}: it pages by itself when ${core} or its alert pipeline goes silent.`,
      leadCs: `Nezávislá kontrola na ${w.host}${w.runtime ? ` (${w.runtime})` : ''}: sama upozorní, když ${core} nebo jeho alertovací pipeline zmlkne.`,
      text: `watchdog ${w.host} ${w.runtime} ${core}`,
      watchdog: { host: w.host, runtime: w.runtime, watches: core },
    });
  }
  for (const v of data.dns.views || []) {
    const clients = viewClients(data, v);
    add('dns-view', v, {
      title: `The ${v} view`,
      lead: VIEW_TEXT[v] || `The ${v} view of ${data.dns.zone}.`,
      leadCs: VIEW_TEXT_CS[v] || `Pohled ${v} na ${data.dns.zone}.`,
      text: `dns view ${v} ${data.dns.zone} ${clients.join(' ')}`,
      view: { name: v, zone: data.dns.zone, resolvers: data.dns.resolvers, clients },
    });
  }
  for (const d of docs) {
    add('doc', d.slug, {
      title: d.title,
      lead: d.description || `${d.path} in the public repository.`,
      text: d.text || `${d.path} ${d.description}`,
      doc: { path: d.path, section: docSection(d.path), description: d.description, audience: d.audience },
    });
  }
  for (const a of data.adrs || []) {
    add('adr', a.id, { title: `ADR ${a.id}: ${a.title}`, lead: `Status: ${a.status}.`, text: a.title, adr: a });
  }
  (data.consensus || []).forEach((c, i) => {
    const n = String(i + 1);
    add('round', n, { title: `Round ${n} (${c.date})`, lead: `${c.resolutions} resolutions, ${c.voices.length} voices.`, leadCs: `${pluralCs(c.resolutions, 'rozhodnutí', 'rozhodnutí', 'rozhodnutí')}, ${pluralCs(c.voices.length, 'hlas', 'hlasy', 'hlasů')}.`, text: c.voices.map((v) => v.kind).join(' '), round: c });
  });
  for (const m of pos.market) {
    add('tool', m.tool, { title: m.tool, lead: m.better, text: `${m.category} ${m.better}`, tool: m });
  }
  const measured = data.measured || { hosts: [] };
  const ports = new Map();
  for (const m of measured.hosts) for (const sv of m.services) (ports.get(sv.port) || ports.set(sv.port, { port: sv.port, proto: sv.proto, names: new Set(), hosts: [] }).get(sv.port)).hosts.push(m.name) && ports.get(sv.port).names.add(sv.name);
  for (const pt of [...ports.values()].sort((a, b) => a.port - b.port)) {
    const names = [...pt.names].join(', ');
    add('port', String(pt.port), { title: `${pt.port}/${pt.proto} ${names}`, lead: `Open on ${plural(pt.hosts.length, 'machine')}, as nmap names it: ${names}.`, leadCs: `Otevřený na ${pluralCs(pt.hosts.length, 'stroji', 'strojích', 'strojích')}, jak jej nmap pojmenuje: ${names}.`, text: `${names} ${pt.hosts.join(' ')}`, port: { ...pt, names } });
  }
  for (const r of (eco && eco.repos) || []) {
    add('repo', r.name, { title: r.name, lead: r.description || 'No description.', leadAside: true, text: `${r.language || ''} ${(r.topics || []).join(' ')}`, repo: r });
  }
  for (const t of data.glossary || []) {
    add('term', t.id, { title: t.term, lead: t.definition, leadCs: t.definition_cs, text: [t.term, ...t.aliases].join(' '), term: t });
  }
  for (const ru of data.rules || []) {
    add('rule', ru.id, { title: ru.title || ru.id, lead: ru.description || ru.statement, leadAside: true, text: `${ru.id} ${ru.statement} ${ru.tags.join(' ')}`, rule: ru });
  }
  for (const rc of data.recipes || []) {
    add('recipe', rc.name, { title: `just ${rc.name}`, lead: rc.doc ? `${rc.doc[0].toUpperCase()}${rc.doc.slice(1)}.` : `The ${rc.name} recipe.`, text: `${rc.group} ${rc.doc}`, recipe: rc });
  }
  // The facets last: their members are the entities above. A value that two spellings share
  // one page for would hide one of them, so it is refused.
  for (const f of FACETS) {
    const of = [...out.values()].filter((x) => x.kind === f.of);
    const groups = new Map();
    for (const m of of) for (const v of new Set(f.values(m).filter(Boolean))) (groups.get(v) || groups.set(v, []).get(v)).push(m);
    const noun = KIND[f.of].label.toLowerCase();
    for (const [value, members] of [...groups].sort(([a], [b]) => a.localeCompare(b))) {
      const id = facetId(f.id, value);
      const at = file('facet', id);
      const clash = [...out.values()].find((x) => x.file === at);
      if (clash) throw new Error(`the facet ${id} and ${clash.kind}:${clash.id} would share the page ${at}`);
      add('facet', id, {
        title: `${f.label}: ${value}`,
        lead: `${f.label} "${value}": ${plural(members.length, noun, many(noun))} of ${of.length}, with how they relate, what else they share and the words they use.`,
        leadCs: `${f.labelCs || f.label} „${value}": ${members.length} z ${of.length} ${(KIND[f.of].pluralCs || KIND[f.of].plural).toLowerCase()}, s tím, jak spolu souvisí, co dalšího sdílejí a slova, která používají.`,
        text: `${f.label} ${value} ${members.map((m) => m.title).join(' ')}`,
        facet: { family: f.id, label: f.label, of: f.of, value, members: members.map((m) => key(m.kind, m.id)) },
      });
    }
  }
  void g;
  return out;
}

// ---------- derived relations: mentions of terms and recipes, the inverse of every reference ----------

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// The words of a term as one whole-word, case-insensitive pattern (its name and every alias).
export const termPattern = (t) => new RegExp(`(?<![\\w-])(?:${[t.term, ...t.aliases].map(escape).join('|')})(?![\\w-])`, 'i');
// What a reader sees of an entity, the text a term or a recipe is looked for in.
const said = (e) => `${e.title} ${e.lead} ${e.text}`;

// The first glossary term a text mentions that is not in `done`: the earliest, the longest of two
// at one place; null when there is none. The one rule for linking terms in prose (here for entity
// pages, in src/lib/docs.mjs for documents).
export function firstTerm(text, glossary, done) {
  const hits = glossary.filter((g) => !done.has(g.id))
    .map((g) => ({ g, m: termPattern(g).exec(text) })).filter((x) => x.m)
    .sort((a, b) => a.m.index - b.m.index || b.m[0].length - a.m[0].length);
  return hits.length ? { term: hits[0].g, index: hits[0].m.index, word: hits[0].m[0] } : null;
}

// One block of plain text (a lead, a fact) with each glossary term linked at its first mention,
// as inline content: the text itself when it mentions none. `self` is the id of a term whose page
// it is on, which never links to itself.
export function withTerms(text, glossary, self) {
  const done = new Set(self ? [self] : []);
  const out = [];
  let rest = text;
  for (let hit = firstTerm(rest, glossary, done); hit; hit = firstTerm(rest, glossary, done)) {
    done.add(hit.term.id);
    if (hit.index) out.push(rest.slice(0, hit.index));
    out.push({ link: file('term', hit.term.id), text: hit.word, entity: key('term', hit.term.id), term: true, title: hit.term.definition });
    rest = rest.slice(hit.index + hit.word.length);
  }
  if (!out.length) return text;
  if (rest) out.push(rest);
  return out;
}

// The sections of an entity page with the glossary linked in every fact that is plain text: one
// fact is one block. Headings, badges, stats, tables and graphs are left as they are.
export function linkFacts(specs, glossary, self) {
  // A set-aside value ({ aside }) is a verbatim document body: its language is not judged, but its
  // glossary terms still link at their first mention, so the body stays interlinked.
  const link = (v) => (typeof v === 'string' ? withTerms(v, glossary, self)
    : v && typeof v === 'object' && typeof v.aside === 'string' ? { aside: withTerms(v.aside, glossary, self) } : v);
  return specs.map((s) => (s.component === 'facts'
    ? { ...s, rows: s.rows.map(([k, v]) => [k, link(v)]) }
    : s));
}

// A section's title or a fact's label that names a collection ("Links", "Watchdog") leads to its
// catalogue. A plain one was one baseline entry per page, so every new machine stopped the deploy.
const CATALOGUE = new Map(KINDS.flatMap((k) => [[k.plural, k.index], [k.label, k.index]]));
export function linkHeadings(specs) {
  return specs.map((s) => ({
    ...s,
    ...(CATALOGUE.has(s.title) && { titleHref: CATALOGUE.get(s.title) }),
    ...(s.component === 'facts' && { rows: s.rows.map(([k, v]) => (CATALOGUE.has(k) ? [k, v, CATALOGUE.get(k)] : [k, v])) }),
  }));
}

// The terms an entity's text uses, in glossary order (never the entity itself).
export function termsIn(data, e) {
  return (data.glossary || []).filter((t) => !(e.kind === 'term' && e.id === t.id) && termPattern(t).test(said(e)));
}

// Every entity whose text mentions a term: the inverse no one lists by hand.
export function mentionsOf(index, t) {
  const re = termPattern(t);
  return [...index.values()].filter((e) => !(e.kind === 'term' && e.id === t.id) && re.test(said(e)));
}

// The recipes a text names as `just <recipe>`.
export function recipesIn(data, text) {
  const names = new Set((data.recipes || []).map((r) => r.name));
  return [...new Set([...String(text).matchAll(/(?<![\w-])just\s+([a-z][a-z0-9_-]*)/g)].map((m) => m[1]).filter((n) => names.has(n)))];
}

// The entities a glossary term's `see` names, resolved; an unresolved reference is dropped here
// and refused by the unit test (unresolvedSee), so a typo never reaches a page.
const seeOf = (index, t) => t.see.map((ref) => index.get(ref)).filter(Boolean);
export const unresolvedSee = (data, index) => (data.glossary || []).flatMap((t) => t.see.filter((ref) => !index.has(ref)).map((ref) => `${t.id} → ${ref}`));

// Who points at an entity from a glossary term's `see`.
const citedBy = (data, index, ref) => (data.glossary || []).filter((t) => t.see.includes(ref)).map((t) => index.get(key('term', t.id)));

// The neighbourhood of any entity as an ego graph: the centre and the entities it relates to. A
// node is named by its title; when two kinds share one (a service and the probe that checks it)
// the later one carries its kind too, so neither hides the other.
function relEgo(e, related, title = 'Relations') {
  const seen = new Map(related.filter((x) => x.key !== key(e.kind, e.id)).map((x) => [x.key, x]));
  const used = new Set([e.title]);
  const around = [...seen.values()].map((x) => {
    const id = used.has(x.e.title) ? `${x.e.title} (${KIND[x.e.kind].label.toLowerCase()})` : x.e.title;
    used.add(id);
    return { ...x, id };
  });
  return {
    component: 'ego', title, label: `Graph of ${e.title} and the ${plural(seen.size, 'entity', 'entities')} it relates to`,
    nodes: [{ id: e.title, href: e.file, center: true, kind: e.kind }, ...around.map((x) => ({ id: x.id, href: x.e.file, center: false, kind: x.e.kind }))],
    edges: around.map((x) => ({ source: e.title, target: x.id, kind: x.rel, cost: 1 })),
  };
}
const rel = (e, r) => ({ key: key(e.kind, e.id), e, rel: r });
const rel_ = rel;
const entityLink = (x) => ({ link: x.file, text: x.title, entity: key(x.kind, x.id) });

// What relates to a service, derived: the machines that run it (the monitoring stack's machine
// for a stack service), the blackbox probes whose name carries it, the alert rules that can fire
// for it and the glossary terms that name it, each as its entity.
export function serviceRelations(data, index, s) {
  const word = new RegExp(`(?<![\\w-])${escape(s.name)}(?![\\w-])`, 'i');
  const head = s.name.split('-')[0];
  const parts = (n) => n.toLowerCase().split(/[-\s]+/);
  const get = (kind, id) => index.get(key(kind, id));
  const hosts = (s.hosts.length ? s.hosts : [data.dns.resolvers[0]]).map((h) => get('host', h));
  const probes = ((data.monitoring || {}).blackbox || [])
    .filter((p) => p.name === s.name || parts(p.name).includes(s.name) || (head.length >= 4 && parts(p.name)[0] === head))
    .map((p) => get('probe', p.name));
  const rules = alertRules(data).rules
    .filter((r) => word.test(r.text) || word.test(r.alert)
      // a service declared on a machine gets a TCP probe (ServiceDown, ServiceAway); one a
      // blackbox probe reaches answers to the probe rules (ProbeFailed, ProbeAway, TlsExpirySoon)
      || (r.group === 'probes' && r.text.includes('‹public_probe›')
        && ((s.hosts.length > 0 && /^Service/.test(r.alert)) || (probes.length > 0 && !/^Service/.test(r.alert))))
      || (Boolean(s.stack) && r.group === 'pipeline'))
    .map((r) => get('alert', r.alert));
  const terms = (data.glossary || []).filter((t) => termPattern(t).test(s.name) || t.see.includes(key('service', s.name))).map((t) => get('term', t.id));
  return { hosts, probes, rules, terms };
}

// The kinds whose catalogue opens with their relation graph.
export const RELATION_KINDS = ['recipe', 'rule', 'term'];

// The whole graph of one kind (a catalogue's relation map): every entity, every edge between two.
export function relationGraph(data, index, kind) {
  const all = [...index.values()].filter((e) => e.kind === kind);
  const edges = [];
  const groupOf = { recipe: (e) => e.recipe.group, rule: (e) => e.rule.source, term: () => 'term' }[kind];
  for (const e of all) {
    if (kind === 'recipe') {
      for (const d of e.recipe.deps) edges.push({ source: e.id, target: d, kind: 'needs' });
      for (const c of e.recipe.calls) edges.push({ source: e.id, target: c, kind: 'calls' });
    } else if (kind === 'rule') {
      for (const d of e.rule.depends_on) edges.push({ source: e.id, target: d, kind: 'builds on' });
    } else {
      for (const ref of e.term.see.filter((r) => r.startsWith('term:'))) edges.push({ source: e.id, target: ref.slice(5), kind: 'see' });
    }
  }
  const ids = new Set(all.map((e) => e.id));
  return {
    component: 'graph', id: 'relations', kind, title: `How the ${KIND[kind].plural.toLowerCase()} relate`,
    label: `Graph of the ${KIND[kind].plural.toLowerCase()} that relate to each other, with an arrow per relation; a node opens its page`,
    nodes: all.map((e) => ({ id: e.id, name: kind === 'term' ? e.title : e.id, href: e.file, group: groupOf(e) })),
    edges: edges.filter((x) => ids.has(x.target)),
  };
}

// The relation graph of some entities of a relation kind (a facet's members): the nodes and the
// edges between two of them, under the same component as the catalogue's map.
export function relationSubgraph(data, index, kind, ids, title) {
  const g = relationGraph(data, index, kind);
  const keep = new Set(ids);
  return { ...g, title, nodes: g.nodes.filter((n) => keep.has(n.id)), edges: g.edges.filter((x) => keep.has(x.source) && keep.has(x.target)) };
}

// The hubs of a relation kind: its entities with the most edges in relationGraph (in and out),
// most first, ties by id; what the landing page promotes, so it changes when the data does.
export function hubs(data, index, kind, n = 5) {
  const g = relationGraph(data, index, kind);
  const degree = new Map(g.nodes.map((x) => [x.id, 0]));
  for (const x of g.edges) for (const id of [x.source, x.target]) degree.set(id, degree.get(id) + 1);
  return g.nodes.map((x) => ({ ...x, degree: degree.get(x.id) }))
    .filter((x) => x.degree > 0)
    .sort((a, b) => b.degree - a.degree || a.id.localeCompare(b.id))
    .slice(0, n);
}

// The one link function: the anchor of an entity, or plain text when the entity has no page.
export function linkTo(index, kind, id, text = id) {
  const e = index.get(key(kind, id));
  return e ? { link: e.file, text: String(text), entity: key(kind, id) } : String(text);
}

// A facet value as the link to its page (the one link function); an empty value is a dash.
export const facetLink = (index, family, value, text = value) => (value ? linkTo(index, 'facet', facetId(family, value), text) : '—');

// Inline content joined by a separator (", ", " → ").
export const join = (items, sep) => items.flatMap((x, i) => (i ? [sep, x] : [x]));

// The text of inline content, as a reader without styles sees it (sorting, filtering, width).
export function plain(node) {
  if (node === null || node === undefined) return '';
  if (Array.isArray(node)) return node.map(plain).join('');
  if (typeof node !== 'object') return String(node);
  // A set-aside value ({ aside }) renders its inner node (components/sections/Rich.tsx), so its
  // reader-visible text is that node's: mirror it here, or sorting and width would read 'undefined'.
  if ('aside' in node) return plain(node.aside);
  return String(node.text ?? node.code ?? node.b ?? node.badge);
}

// Breadcrumbs: homenet › catalogue › entity.
export function crumbs(e) {
  const k = KIND[e.kind];
  return [{ title: k.plural, href: k.index }, { title: e.title }];
}

// Previous and next entity of the same kind, in catalogue order.
export function pager(index, e) {
  const same = [...index.values()].filter((x) => x.kind === e.kind);
  const i = same.findIndex((x) => x.id === e.id);
  return { prev: same[i - 1] || null, next: same[i + 1] || null };
}

// The search index: every page and every entity, with the words a reader might type.
export function searchIndex(index, pages) {
  return [
    ...pages.map((p) => ({ t: p.title, k: 'Page', h: p.file, x: p.lead })),
    ...KINDS.map((k) => ({ t: k.plural, k: 'Catalogue', h: k.index, x: k.lead })),
    ...[...index.values()].map((e) => ({ t: e.title, k: KIND[e.kind].label, h: e.file, x: `${e.lead} ${e.text}` })),
  ];
}

// Counts per kind, for the sidebar badges and the catalogue.
export function counts(index) {
  return Object.fromEntries(KINDS.map((k) => [k.kind, [...index.values()].filter((e) => e.kind === k.kind).length]));
}

// ---------- page composition: each kind's sections, as component specs ----------

const L = (index, kind, id, text) => linkTo(index, kind, id, text);
const vertex = (data, index, name) => L(index, vertexKind(data, name), name);

// The neighbourhood of one vertex, or of several at once (a link's two ends): each centre, its
// neighbours and every link between a centre and a neighbour, each link once.
function ego(data, index, center, title = bit('Okolí', 'Neighbourhood')) {
  const centers = [].concat(center);
  const edges = new Map();
  for (const c of centers) for (const n of neighbours(data, c)) {
    const id = [c, n.name].sort().join('--');
    if (!edges.has(id)) edges.set(id, { source: c, target: n.name, kind: n.kind, cost: n.cost });
  }
  const names = [...centers, ...[...edges.values()].map((x) => x.target)].filter((v, i, a) => a.indexOf(v) === i);
  return {
    component: 'ego',
    title,
    label: `Graph of ${centers.join(' and ')} and ${plural(names.length - centers.length, 'neighbour')}`,
    nodes: names.map((n) => ({
      id: n, href: index.get(key(vertexKind(data, n), n)).file, center: centers.includes(n), kind: vertexKind(data, n),
    })),
    edges: [...edges.values()],
  };
}

// The part of the network some links make: their vertices (each linked, grouped by role or
// kind) and the links themselves, drawn by `Relations` of components/sections.
function subgraph(data, index, links, { id, title, label }) {
  const names = [...new Set(links.flatMap((l) => [l.from, l.to]))].sort();
  const groupOf = (n) => (data.hosts.find((h) => h.name === n) || { role: vertexKind(data, n) }).role;
  return {
    component: 'graph', id, kind: 'node', noun: 'node', title, label,
    nodes: names.map((n) => ({ id: n, name: n, href: index.get(key(vertexKind(data, n), n)).file, group: groupOf(n) })),
    edges: links.map((l) => ({ source: l.from, target: l.to, kind: l.kind })),
  };
}

// The measured round-trip time to some machines, LAN and tailnet side by side: what the core saw,
// with its date in the title (never the vantage itself, which measures 0). None when nothing was
// measured for them.
function rttBars(data, index, names, what) {
  const v = data.measured;
  const avg = (p) => (p && p.loss < 1 && p.rtt_ms ? p.rtt_ms.avg : null);
  const items = names.filter((n) => n !== v.vantage).map((n) => [n, measuredOf(data, n)]).filter(([, m]) => m)
    .map(([n, m]) => ({ name: n, href: index.get(key('host', n)).file, values: [avg(m.lan), avg(m.tailnet)] }));
  if (!items.length) return [];
  return [{ component: 'bars', id: 'rtt', title: `Round-trip time to ${what}, measured from ${v.vantage} on ${v.measured_at}`, label: `Bars of average round-trip time to ${what}, over the LAN and the tailnet`, unit: ' ms', series: ['LAN', 'tailnet'], items }];
}

// The shortest paths (algoglyph's, from data.paths) that cross a link, either way.
const pathsOver = (data, l) => algoglyphPaths(data).routes.filter((r) => r.path.some((v, i) => (v === l.from && r.path[i + 1] === l.to) || (v === l.to && r.path[i + 1] === l.from)));

// What every machine loses when some links are gone: its way out (to the internet) and its way to
// the nearest other DNS resolver, before and after; only the machines whose way changes.
export function lossWithout(data, cut) {
  const after = { ...data, links: data.links.filter((l) => !cut.includes(linkId(l))) };
  const exit = nodes(data).some((n) => n.name === 'internet') ? 'internet' : null;
  const best = (d, from, tos) => tos.map((t) => shortestPath(d, from, t)).filter(Boolean).sort((a, b) => a.cost - b.cost)[0] || null;
  const way = (d, h) => ({
    out: exit ? shortestPath(d, h.name, exit) : null,
    dns: best(d, h.name, data.dns.resolvers.filter((x) => x !== h.name)),
  });
  const same = (a, b) => (a ? a.path.join(' ') : '') === (b ? b.path.join(' ') : '');
  return data.hosts.map((h) => ({ name: h.name, before: way(data, h), after: way(after, h) }))
    .filter((x) => !same(x.before.out, x.after.out) || !same(x.before.dns, x.after.dns));
}
const costOf = (r) => (r ? `cost ${r.cost}` : 'lost');
// The page of the glossary term a label names (its term or an alias, any case), so a stat whose
// label is a term leads to it; undefined when no term names it.
export function termHref(data, index, label) {
  const t = (data.glossary || []).find((g) => [g.term, ...g.aliases].some((w) => w.toLowerCase() === label.toLowerCase()));
  return t ? index.get(key('term', t.id)).file : undefined;
}
// One way before and after, as a reader reads it: unchanged, another path at the same cost, or the new cost.
export function change(before, after) {
  const path = (r) => (r ? r.path.join(' ') : '');
  if (path(before) === path(after)) return 'unchanged';
  return before && after && before.cost === after.cost ? `another path, ${costOf(after)}` : `${costOf(before)} → ${costOf(after)}`;
}

function linksTable(data, index, name) {
  return {
    component: 'table',
    title: bit('Spoje', 'Links'),
    headers: ['Neighbour', 'Kind', 'Cost', 'Link'],
    rows: data.links.filter((l) => l.from === name || l.to === name).map((l) => {
      const other = l.from === name ? l.to : l.from;
      return [vertex(data, index, other), L(index, 'kind', l.kind), String(l.cost), L(index, 'link', linkId(l), 'details')];
    }),
    empty: bl('Žádné spoje.', 'No links.'),
  };
}

function routesFrom(data, index, name) {
  const g = algoglyphPaths(data);
  const rows = g.routes.filter((r) => r.path.includes(name)).map((r) => [
    vertex(data, index, r.from), vertex(data, index, r.to), join(r.path.map((v) => (v === name ? { b: v } : vertex(data, index, v))), ' → '), String(r.cost),
  ]);
  return { component: 'table', title: bit('Nejkratší cesty skrz něj', 'Shortest paths through it'), subtitle: bl(`Spočteno algoglyphem${g.version ? ` ${g.version}` : ''} nad cenami spojů.`, `Computed by algoglyph${g.version ? ` ${g.version}` : ''} over the link costs.`), headers: ['From', 'To', 'Path', 'Cost'], rows, empty: bl('Žádná spočtená cesta tudy nevede.', 'No computed path passes here.') };
}

const yes = (b) => (b ? 'yes' : 'no');
const ms = (v) => (v === null || v === undefined ? '—' : `${v} ms`);
// A bilingual prose value {cs,en} for the section renderer (components/sections/Sections.tsx `L`):
// a Czech block with the English stacked under it. Use it for every prose label, subtitle, empty
// state and action text so the body is Czech and English, not only the lead. `yn` is bilingual
// yes/no. Proper nouns, codes, numbers and entity links stay language-neutral and need no bl().
const bl = (cs, en) => ({ cs, en });
// A plain "Czech / English" string for a heading or a label that must be a string (the gate sets a
// balanced "cs / en" bit string aside). Mirrors components/ui/Bi.tsx `bit`.
const bit = (cs, en) => `${cs} / ${en}`;
const yn = (b) => bl(b ? 'ano' : 'ne', b ? 'yes' : 'no');
// A data-authored English string with its optional Czech translation from the data: bilingual when
// the Czech is present, plain English until the data carries it (so a page stays English, never
// half-translated). Used for glossary definitions and alert summaries whose Czech lives in the
// source of truth (docs/glossary.yaml, docs/alert-summaries-cs.yaml) and flows through homenet.json.
const biData = (en, cs) => (cs ? bl(cs, en) : en);

// What the core measured about one machine: reachability, the hop path, open ports, its system.
function measuredSections(data, index, name) {
  const m = measuredOf(data, name);
  if (!m) return [];
  const v = data.measured;
  const path = (p) => (p ? `${p.loss === 1 ? 'no answer' : `${ms(p.rtt_ms && p.rtt_ms.avg)} average (${ms(p.rtt_ms && p.rtt_ms.min)} to ${ms(p.rtt_ms && p.rtt_ms.max)})`}, ${Math.round(p.loss * 100)} % loss, ${plural(p.hops.length, 'hop')}` : 'no address of this kind');
  const sys = m.system;
  const out = [
    { component: 'facts', title: bit(`Měřeno z ${v.vantage} dne ${v.measured_at}`, `Measured from ${v.vantage} on ${v.measured_at}`), rows: [
      [bl('Stav', 'State'), { up: m.up, text: m.up ? 'answers' : 'does not answer' }],
      [bl('Přes LAN', 'Over the LAN'), path(m.lan)], [bl('Přes tailnet', 'Over the tailnet'), path(m.tailnet)],
      [bl('Otevřené TCP porty', 'Open TCP ports'), String(m.services.length)],
      [bl('Nástroje', 'Tools'), Object.entries(v.tools).map(([t, ver]) => `${t} ${ver}`).join(', ')],
    ] },
  ];
  const hops = [['lan', m.lan], ['tailnet', m.tailnet]].filter(([, p]) => p && p.hops.length);
  if (hops.length) {
    out.push({ component: 'hops', id: 'hops', title: bit('Skoky od jádra', 'Hops from the core'), label: `Round-trip time per hop from ${v.vantage} to ${name}`, series: hops.map(([k, p]) => ({ name: k, hops: [{ name: v.vantage, rtt_ms: 0 }, ...p.hops].map((h) => ({ ...h, href: (index.get(key(vertexKind(data, h.name), h.name)) || {}).file || null })) })) });
  }
  out.push({ component: 'table', title: bit('Otevřené porty (nmap, TCP connect)', 'Open ports (nmap, TCP connect)'), sort: true, headers: ['Port', 'Service', 'Protocol'], rows: m.services.map((s) => [L(index, 'port', String(s.port)), s.name, s.proto]), empty: m.up ? bl('Žádný otevřený port mezi 200 nejběžnějšími.', 'No open port among the 200 most common.') : bl('Neskenováno: stroj neodpověděl.', 'Not scanned: the machine did not answer.') });
  if (sys) {
    out.push({ component: 'stats', items: [
      { value: sys.cores ?? '—', label: 'CPU cores' }, { value: sys.mem_gb ?? '—', label: 'GB memory' },
      { value: sys.disk_used_pct === null || sys.disk_used_pct === undefined ? '—' : `${sys.disk_used_pct} %`, label: `of ${sys.disk_gb ?? '?'} GB disk used` },
      { value: sys.load1 ?? '—', label: `load, up ${sys.uptime_days ?? '?'} days` },
    ] });
    out.push({ component: 'facts', title: bit('Systém (uname, os-release)', 'System (uname, os-release)'), rows: [[bl('Jádro', 'Kernel'), sys.kernel || bl('zadrženo: nese soukromé jméno', 'withheld: it carries a private name')], [bl('Stroj', 'Machine'), sys.machine || '—'], [bl('Operační systém', 'Operating system'), sys.os || '—']] });
  }
  return out;
}
// A severity as a badge, linked to its facet page when it has one.
const sev = (s, index) => {
  const f = index && index.get(key('facet', facetId('severity', s)));
  return { badge: s, tone: SEVERITY_TONE[s] || 'gray', severity: s, ...(f ? { link: f.file, entity: key('facet', f.id) } : {}) };
};
const ruleClass = (index, c) => {
  const f = index.get(key('facet', facetId('rule-class', c)));
  return { badge: c, tone: c === 'blocking' ? 'red' : 'gray', ...(f ? { link: f.file, entity: key('facet', f.id) } : {}) };
};
// NFS: the export's admitted clients on the NAS, and on each client the NAS it mounts (the inverse,
// derived from the same list). A machine in neither role shows neither block.
function nfsSections(data, index, h) {
  const out = [];
  if ((h.nfs_clients || []).length) out.push({ component: 'badges', title: bit('Klienti NFS, které export přijímá', 'NFS clients the export admits'), items: h.nfs_clients.map((c) => L(index, 'host', c)) });
  const servers = data.hosts.filter((s) => (s.nfs_clients || []).includes(h.name));
  if (servers.length) out.push({ component: 'badges', title: bit('Připojuje přes NFS z', 'Mounts over NFS from'), items: servers.map((s) => L(index, 'host', s.name)) });
  return out;
}

// The inverse of serviceRelations: every service whose derived relations hold the entity `ref`
// (`probes` or `rules`), so a probe or an alert rule names the services it checks or fires for.
export function servicesWith(data, index, field, ref) {
  return [...index.values()].filter((x) => x.kind === 'service'
    && serviceRelations(data, index, x.service)[field].some((y) => key(y.kind, y.id) === ref));
}

// Every entity other than `e` whose text names one of `words` as a whole word (documents
// included, facets left out: their text is their members' names), in index order. The inverse
// "mentioned in" no page lists by hand.
export function mentionedIn(index, e, words) {
  const re = new RegExp(`(?<![\\w-])(?:${words.map(escape).join('|')})(?![\\w-])`);
  return [...index.values()].filter((x) => x.kind !== 'facet' && !(x.kind === e.kind && x.id === e.id) && re.test(said(x)));
}

// The glossary terms an entity's text uses and the terms whose `see` cites it, each once.
const termsOf = (data, index, e) => [...new Set([
  ...termsIn(data, e).map((t) => index.get(key('term', t.id))),
  ...citedBy(data, index, key(e.kind, e.id)),
])];

// The table of pages that mention an entity, with their kind.
const mentionTable = (mentions, subtitle) => ({
  component: 'table', title: bit('Zmíněno na', 'Mentioned in'), subtitle, sort: true, headers: ['Page', 'Kind'],
  rows: mentions.map((x) => [entityLink(x), { link: KIND[x.kind].index, text: KIND[x.kind].label }]), empty: bl('Zatím jej nezmiňuje žádná jiná stránka.', 'No other page mentions it yet.'),
});

// The consensus round an entity of the positioning came from (its folder's date), or null.
const roundOf = (data, index) => {
  const at = (data.consensus || []).findIndex((c) => c.date === positioning(data).date);
  return at < 0 ? null : index.get(key('round', String(at + 1)));
};

export const COMPOSE = {
  host(e, data, index) {
    const h = e.host;
    const rules = alertsFor(data, h.name);
    const toCore = algoglyphPaths(data).routes.find((r) => r.from === h.name);
    return [
      { component: 'stats', items: [
        { value: neighbours(data, h.name).length, label: 'links' },
        { value: (h.services || []).length, label: 'services' },
        { value: rules.length, label: 'alert rules can fire' },
        { value: toCore ? toCore.cost : '—', label: toCore ? `route cost to ${toCore.to}` : 'no computed route' },
      ] },
      { component: 'facts', title: bit('Fakta', 'Facts'), rows: [
        [bl('Role', 'Role'), L(index, 'role', h.role)], [bl('Operační systém', 'Operating system'), facetLink(index, 'os', h.os)], [bl('Architektura', 'Architecture'), facetLink(index, 'arch', h.arch)],
        [bl('Připojeno přes', 'Attached by'), facetLink(index, 'attachment', h.attachment)], [bl('Na tailnetu', 'On the tailnet'), yn(h.tailnet)], [bl('DNS jméno', 'DNS name'), { code: `${h.name}.${data.dns.zone}` }],
        [bl('Ptá se v DNS pohledu', 'Asks in the DNS view'), L(index, 'dns-view', h.attachment === 'tailnet' ? 'tailnet' : 'lan')],
        [bl('DNS resolver', 'DNS resolver'), yn(h.dns_resolver)], [bl('Agent metrik', 'Metrics agent'), yn(h.agent)], [bl('Smí pážovat', 'May page'), yn(h.pages)],
        [bl('Hlídač', 'Watchdog'), ((data.observability || {}).watchdogs || []).includes(h.name) ? L(index, 'watchdog', h.name, 'yes') : yn(false)],
      ] },
      ego(data, index, h.name),
      linksTable(data, index, h.name),
      { component: 'badges', title: bit('Služby', 'Services'), items: (h.services || []).map((s) => L(index, 'service', s)), empty: bl('Žádné deklarované služby.', 'No declared services.') },
      ...nfsSections(data, index, h),
      { component: 'badges', title: bit('Blackbox sondy, které na něj dosáhnou', 'Blackbox probes that reach it'), items: ((data.monitoring || {}).blackbox || []).filter((p) => p.host === h.name).map((p) => L(index, 'probe', p.name)), empty: bl('Žádná blackbox sonda na něj nedosáhne.', 'No blackbox probe reaches it.') },
      routesFrom(data, index, h.name),
      { component: 'table', title: bit('Alertová pravidla, která tu mohou spustit', 'Alert rules that can fire here'), subtitle: h.pages ? bl('Pravidlo se severitou page vzbudí majitele kvůli tomuto stroji.', 'A page-severity rule wakes the owner for this machine.') : bl('Tento stroj nikdy nepážuje: jeho pravidla upozorňují bez urgence.', 'This machine never pages: its rules notify without urgency.'), headers: ['Rule', 'Group', 'Severity', 'Summary'], rows: rules.map((r) => [L(index, 'alert', r.alert), facetLink(index, 'alert-group', r.group), sev(r.severity, index), r.text]), empty: bl('Žádné pravidlo tento stroj nehlídá.', 'No rule watches this machine.') },
      ...measuredSections(data, index, h.name),
      { component: 'actions', title: bit('V souvislostech', 'See it in context'), items: [
        { text: bl('Co jádro naměřilo', 'What the core measured'), href: pageHref('measured') },
        { text: bl('Síťový graf', 'The network graph'), href: pageHref('network', { node: h.name }) },
        { text: bl('DNS simulátor', 'The DNS simulator'), href: pageHref('dns', { target: h.name }) },
        { text: bl('Všechny stroje', 'Every machine'), href: KIND.host.index },
      ] },
    ];
  },
  node(e, data, index) {
    const inet = e.id === 'internet' && data.measured ? data.measured.internet : null;
    const hops = inet ? [{ component: 'hops', id: 'hops', title: bit(`Cesta ven, trasovaná z ${data.measured.vantage}`, `The way out, traced from ${data.measured.vantage}`), label: 'Round-trip time per hop from the core to the internet', series: [{ name: 'internet', hops: [{ name: data.measured.vantage, rtt_ms: 0 }, ...inet.hops].map((h) => ({ ...h, href: (index.get(key(vertexKind(data, h.name), h.name)) || {}).file || null })) }] }] : [];
    return [ego(data, index, e.id), ...hops, linksTable(data, index, e.id), routesFrom(data, index, e.id)];
  },
  port(e, data, index) {
    const pt = e.port;
    const v = data.measured;
    const words = [...new Set(pt.names.split(', '))];
    const touches = (t) => { const ws = String(t).toLowerCase().split(/[^a-z0-9]+/); return words.some((w) => ws.includes(w.toLowerCase())) || ws.includes(String(pt.port)); };
    const probes = ((data.monitoring || {}).blackbox || []).filter((p) => touches(`${p.name} ${p.check}`));
    const rules = alertRules(data).rules.filter((r) => touches(`${r.alert} ${r.text}`));
    const services = [...new Set(words)].map((w) => index.get(key('service', w))).filter(Boolean);
    const hostE = pt.hosts.map((h) => index.get(key('host', h)));
    return [
      { component: 'stats', items: [
        { value: pt.hosts.length, label: pt.hosts.length === 1 ? 'machine answers on it' : 'machines answer on it' },
        { value: words.length, label: words.length === 1 ? 'service name, as nmap reads it' : 'service names, as nmap reads them' },
        { value: probes.length, label: 'blackbox probes touch it' },
        { value: rules.length, label: 'alert rules name it' },
      ] },
      { component: 'facts', title: bit(`Měřeno z ${v.vantage} dne ${v.measured_at}`, `Measured from ${v.vantage} on ${v.measured_at}`), rows: [
        [bl('Port', 'Port'), `${pt.port}/${pt.proto}`], [bl('Služba, jak ji nmap pojmenuje', 'Service, as nmap names it'), pt.names], [bl('Otevřený na', 'Open on'), plural(pt.hosts.length, 'machine')],
        [bl('Zdroj', 'Source'), bl(`${Object.entries(v.tools).map(([t, ver]) => `${t} ${ver}`).join(', ')}; TCP connect sken 200 nejběžnějších portů, spuštěný přes just measure`, `${Object.entries(v.tools).map(([t, ver]) => `${t} ${ver}`).join(', ')}; a TCP connect scan of the 200 most common ports, run by just measure`)],
      ] },
      relEgo(e, [...hostE.map((x) => rel(x, 'open on')), ...services.map((x) => rel(x, 'service')), ...probes.map((p) => rel(index.get(key('probe', p.name)), 'probed by')), ...rules.map((r) => rel(index.get(key('alert', r.alert)), 'alerts'))], bit('Jak se připojuje', 'How it connects')),
      { component: 'table', title: bit('Stroje, které na něm odpovídají', 'Machines that answer on it'), sort: true, headers: ['Machine', 'Role', 'Service there', 'Open ports there'],
        rows: pt.hosts.map((h) => {
          const m = measuredOf(data, h);
          const here = m.services.filter((x) => x.port === pt.port).map((x) => L(index, 'service', x.name));
          return [L(index, 'host', h), L(index, 'role', data.hosts.find((x) => x.name === h).role), join(here, ', '), join(m.services.filter((x) => x.port !== pt.port).map((x) => L(index, 'port', String(x.port))), ', ')];
        }), empty: bl('Žádné.', 'None.') },
      ...rttBars(data, index, pt.hosts, `the machines that answer on ${pt.port}`),
      { component: 'table', title: bit('Blackbox sondy a alertová pravidla, která se ho týkají', 'Blackbox probes and alert rules that touch it'), subtitle: bl(`Odvozeno: sonda nebo pravidlo, jehož jméno nebo text jmenuje ${pt.names} nebo číslo portu.`, `Derived: a probe or a rule whose name or text names ${pt.names} or the port number.`), headers: ['Check', 'Kind', 'What it says'],
        rows: [...probes.map((p) => [L(index, 'probe', p.name), 'probe', p.check]), ...rules.map((r) => [L(index, 'alert', r.alert), sev(r.severity, index), r.text])],
        empty: bl('Žádná sonda ani pravidlo ho nejmenuje.', 'No probe or rule names it.') },
      { component: 'actions', title: bit('V souvislostech', 'See it in context'), items: [{ text: bl('Co jádro naměřilo', 'What the core measured'), href: pageHref('measured') }, { text: bl('Všechny otevřené porty', 'Every open port'), href: KIND.port.index }] },
    ];
  },
  link(e, data, index) {
    const l = e.link;
    const uses = pathsOver(data, l);
    const lost = lossWithout(data, [linkId(l)]);
    const ends = [l.from, l.to];
    const roleOf = (n) => (data.hosts.find((h) => h.name === n) ? L(index, 'role', data.hosts.find((h) => h.name === n).role) : L(index, 'node', n, 'virtual node'));
    const same = data.links.filter((x) => x.kind === l.kind && linkId(x) !== linkId(l));
    return [
      { component: 'stats', items: [
        { value: l.cost, label: 'routing cost', href: termHref(data, index, 'routing cost') },
        { value: uses.length, label: uses.length === 1 ? 'shortest path crosses it' : 'shortest paths cross it' },
        { value: lost.length, label: lost.length === 1 ? 'machine reroutes or is cut off without it' : 'machines reroute or are cut off without it' },
        { value: same.length + 1, label: `${l.kind} links in all` },
      ] },
      { component: 'facts', title: bit('Fakta', 'Facts'), rows: [[bl('Z', 'From'), vertex(data, index, l.from)], [bl('Do', 'To'), vertex(data, index, l.to)], [bl('Druh', 'Kind'), L(index, 'kind', l.kind)], [bl('Cena cesty', 'Routing cost'), String(l.cost)], [bl('Co to je', 'What it is'), bl(KIND_TEXT_CS[l.kind] || l.kind, KIND_TEXT[l.kind] || l.kind)], [bl('Role jeho konců', 'Roles of its ends'), join(ends.map(roleOf), ' ↔ ')]] },
      ego(data, index, ends, bit('Kolem jeho dvou konců', 'Around its two ends')),
      { component: 'table', title: bit('Nejkratší cesty přes tento spoj', 'Shortest paths over this link'), subtitle: bl('Spočteno algoglyphem nad cenami spojů.', 'Computed by algoglyph over the link costs.'), headers: ['From', 'To', 'Path', 'Cost'], rows: uses.map((r) => [vertex(data, index, r.from), vertex(data, index, r.to), join(r.path.map((v) => vertex(data, index, v)), ' → '), String(r.cost)]), empty: bl('Žádnou spočtenou nejkratší cestu nevyužívá.', 'No computed shortest path uses it.') },
      { component: 'table', title: bit('Bez tohoto spoje', 'Without this link'), subtitle: bl('Odvozeno: cesta ven každého stroje a jeho cesta k nejbližšímu jinému DNS resolveru, přepočtené bez něj (Dijkstra nad cenami spojů).', 'Derived: every machine\'s way out and its way to the nearest other DNS resolver, recomputed without it (Dijkstra over the link costs).'), headers: ['Machine', 'Way out', 'Way to a resolver'],
        rows: lost.map((x) => [L(index, 'host', x.name), change(x.before.out, x.after.out), change(x.before.dns, x.after.dns)]),
        empty: bl('Nic se nemění: každý stroj si drží cestu ven i cestu k resolveru.', 'Nothing changes: every machine keeps its way out and its way to a resolver.') },
      ...rttBars(data, index, ends.filter((n) => data.hosts.some((h) => h.name === n)), `its ends`),
      { component: 'badges', title: bit(`Ostatní spoje druhu ${l.kind}`, `Other ${l.kind} links`), items: same.map((x) => L(index, 'link', linkId(x), `${x.from} ↔ ${x.to}`)), empty: bl(`Jediný spoj druhu ${l.kind}.`, `The only ${l.kind} link.`) },
      { component: 'actions', title: bit('V souvislostech', 'See it in context'), items: [{ text: bl('Síťový graf', 'The network graph'), href: pageHref('network', { node: l.from }) }, { text: bl('Všechny spoje', 'Every link'), href: KIND.link.index }] },
    ];
  },
  kind(e, data, index) {
    const links = data.links.filter((l) => l.kind === e.id);
    const joined = [...new Set(links.flatMap((l) => [l.from, l.to]))];
    const crossing = new Set(links.flatMap((l) => pathsOver(data, l).map((r) => `${r.from}>${r.to}`)));
    return [
      { component: 'stats', items: [
        { value: links.length, label: links.length === 1 ? 'link' : 'links' },
        { value: joined.length, label: 'nodes it joins' },
        { value: e.linkKind.cost, label: 'routing cost', href: termHref(data, index, 'routing cost') },
        { value: crossing.size, label: 'shortest paths use it' },
      ] },
      { component: 'facts', title: bit('Fakta', 'Facts'), rows: [[bl('Co to je', 'What it is'), bl(KIND_TEXT_CS[e.id] || e.linkKind.text, e.linkKind.text)], [bl('Cena cesty', 'Routing cost'), String(e.linkKind.cost)], [bl('Spoje', 'Links'), String(links.length)]] },
      subgraph(data, index, links, { id: 'joins', title: bit(`Co spoje druhu ${e.id} spojují`, `What the ${e.id} links join`), label: `Graph of every ${e.id} link and the nodes it joins; click a node to open its page` }),
      { component: 'table', title: bit(`Každý spoj druhu ${e.id}`, `Every ${e.id} link`), sort: true, headers: ['From', 'To', 'Cost', 'Shortest paths over it', 'Link'], rows: links.map((l) => [vertex(data, index, l.from), vertex(data, index, l.to), String(l.cost), String(pathsOver(data, l).length), L(index, 'link', linkId(l), 'details')]), empty: bl('Žádné.', 'None.') },
      ...rttBars(data, index, joined.filter((n) => data.hosts.some((h) => h.name === n)), `the machines ${e.id} links join`),
      { component: 'table', title: bit('Všechny druhy spojů, srovnané', 'Every link kind, compared'), sort: true, headers: ['Kind', 'What it is', 'Routing cost', 'Links'], rows: linkKinds(data).map((k) => [k.kind === e.id ? { b: k.kind } : L(index, 'kind', k.kind), k.text, String(k.cost), String(k.links)]), empty: bl('Žádné.', 'None.') },
      { component: 'actions', title: bit('V souvislostech', 'See it in context'), items: [{ text: bl('Síťový graf', 'The network graph'), href: pageHref('network') }, { text: bl('Všechny druhy spojů', 'Every link kind'), href: KIND.kind.index }] },
    ];
  },
  role(e, data, index) {
    const hosts = data.hosts.filter((h) => h.role === e.id);
    const names = hosts.map((h) => h.name);
    const links = data.links.filter((l) => names.includes(l.from) || names.includes(l.to));
    const services = [...new Set(hosts.flatMap((h) => h.services || []))].sort();
    const rules = [...new Map(hosts.flatMap((h) => alertsFor(data, h.name)).map((r) => [r.alert, r])).values()];
    const byKind = linkKinds(data).map((k) => [k.kind, links.filter((l) => l.kind === k.kind).length]).filter(([, n]) => n);
    return [
      { component: 'stats', items: [
        { value: hosts.length, label: hosts.length === 1 ? 'machine' : 'machines' },
        { value: services.length, label: 'services they run' },
        { value: links.length, label: 'links they have' },
        { value: rules.length, label: 'alert rules can fire for them' },
      ] },
      { component: 'facts', title: bit('Fakta', 'Facts'), rows: [[bl('K čemu je', 'What it is for'), bl(ROLE_TEXT_CS[e.id] || e.id, ROLE_TEXT[e.id] || e.id)], [bl('Stroje', 'Machines'), String(hosts.length)], [bl('Smí pážovat', 'May page'), yn(data.monitoring.page_roles.includes(e.id))]] },
      { component: 'table', title: bit('Stroje v této roli', 'Machines in this role'), sort: true, headers: ['Machine', 'OS', 'Attached by', 'Tailnet', 'Services it runs', 'Its links'], rows: hosts.map((h) => [L(index, 'host', h.name), facetLink(index, 'os', h.os), facetLink(index, 'attachment', h.attachment), yes(h.tailnet), String((h.services || []).length), String(neighbours(data, h.name).length)]), empty: bl('Žádné.', 'None.') },
      subgraph(data, index, links, { id: 'role-links', title: bit(`Kde ${plural(hosts.length, e.id)} sedí`, `Where the ${plural(hosts.length, e.id)} sit`), label: `Graph of the machines in the ${e.id} role, their neighbours and the links between them; click a node to open its page` }),
      { component: 'badges', title: bit('Služby, které provozují', 'Services they run'), items: services.map((x) => L(index, 'service', x)), empty: bl('Žádné deklarované služby.', 'No declared services.') },
      { component: 'table', title: bit('Jejich spoje, podle druhu', 'Their links, by kind'), headers: ['Kind', 'How many'], rows: byKind.map(([k, n]) => [L(index, 'kind', k), String(n)]), empty: bl('Žádné spoje.', 'No links.') },
      ...rttBars(data, index, names, `the machines in this role`),
      { component: 'table', title: bit('Alertová pravidla, která pro ně mohou spustit', 'Alert rules that can fire for them'), headers: ['Rule', 'Severity', 'Machines'], rows: rules.map((r) => [L(index, 'alert', r.alert), sev(r.severity, index), join(names.filter((n) => alertsFor(data, n).some((x) => x.alert === r.alert)).map((n) => L(index, 'host', n)), ', ')]), empty: bl('Žádné pravidlo je nehlídá.', 'No rule watches them.') },
      { component: 'actions', title: bit('V souvislostech', 'See it in context'), items: [{ text: bl('Síťový graf', 'The network graph'), href: pageHref('network') }, { text: bl('Všechny role', 'Every role'), href: KIND.role.index }] },
    ];
  },
  service(e, data, index) {
    const s = e.service;
    const rel = serviceRelations(data, index, s);
    const v = data.measured;
    const avg = (p) => (p && p.loss < 1 && p.rtt_ms ? p.rtt_ms.avg : null);
    const measured = rel.hosts.map((h) => [h, measuredOf(data, h.id)]).filter(([, m]) => m);
    return [
      { component: 'stats', items: [
        { value: rel.hosts.length, label: rel.hosts.length === 1 ? 'machine runs it' : 'machines run it' },
        { value: rel.probes.length, label: 'blackbox probes reach it' },
        { value: rel.rules.length, label: 'alert rules can fire for it' },
        { value: rel.terms.length, label: 'glossary terms' },
      ] },
      { component: 'facts', title: bit('Fakta', 'Facts'), rows: [[bl('Běží na', 'Runs on'), s.hosts.length ? join(s.hosts.map((h) => L(index, 'host', h)), ', ') : [bl('monitorovací stack na ', 'the monitoring stack on '), L(index, 'host', data.dns.resolvers[0])]], [bl('Image', 'Image'), s.stack ? s.stack.image : '—'], [bl('Verze', 'Version'), s.stack ? s.stack.version : '—'], [bl('Součást', 'Part of'), s.stack ? bl('monitorovacího stacku', 'the monitoring stack') : bl('stroje, deklarováno v inventáři', 'a machine, declared in the inventory')]] },
      relEgo(e, [...rel.hosts.map((x) => rel_(x, 'runs on')), ...rel.probes.map((x) => rel_(x, 'probed by')), ...rel.rules.map((x) => rel_(x, 'alerts')), ...rel.terms.map((x) => rel_(x, 'term'))], bit('Jak se připojuje', 'How it connects')),
      ...(measured.length ? [{ component: 'bars', id: 'rtt', title: `Round-trip time to the machines that run it, from ${v.vantage}`, label: `Bars of average round-trip time to each machine running ${s.name}, over the LAN and the tailnet`, unit: ' ms', series: ['LAN', 'tailnet'], items: measured.map(([h, m]) => ({ name: h.id, href: h.file, values: [avg(m.lan), avg(m.tailnet)] })) }] : []),
      { component: 'table', title: bit('Blackbox sondy, které na ni dosáhnou', 'Blackbox probes that reach it'), headers: ['Probe', 'Kind', 'Expects', 'May page'], rows: rel.probes.map((x) => [entityLink(x), x.probe.kind, x.probe.check, yes(x.probe.pages)]), empty: bl('Žádná blackbox sonda ji nejmenuje.', 'No blackbox probe names it.') },
      { component: 'table', title: bit('Alertová pravidla, která pro ni mohou spustit', 'Alert rules that can fire for it'), subtitle: bl('Odvozeno: pravidlo, jehož text jmenuje službu, pravidla sond pro službu deklarovanou na stroji a pravidla pipeline monitorovacího stacku.', 'Derived: a rule whose text names the service, the per-service probe rules for a service declared on a machine, and the pipeline rules for the monitoring stack.'), headers: ['Rule', 'Group', 'Severity', 'Summary'], rows: rel.rules.map((x) => [entityLink(x), facetLink(index, 'alert-group', x.rule.group), sev(x.rule.severity, index), x.rule.text]), empty: bl('Žádné pravidlo ji nehlídá.', 'No rule watches it.') },
      { component: 'badges', title: bit('Slovníkové pojmy', 'Glossary terms'), items: rel.terms.map(entityLink), empty: bl('Žádný slovníkový pojem ji nejmenuje.', 'No glossary term names it.') },
      { component: 'actions', title: bit('V souvislostech', 'See it in context'), items: [{ text: bl('Monitorovací pipeline', 'The monitoring pipeline'), href: pageHref('observability') }, { text: bl('Všechny služby', 'Every service'), href: KIND.service.index }] },
    ];
  },
  alert(e, data, index) {
    const r = e.rule;
    const all = alertRules(data).rules;
    const hosts = data.hosts.filter((h) => watches(r, h.name));
    const group = all.filter((x) => x.group === r.group && x.alert !== r.alert);
    const services = servicesWith(data, index, 'rules', key('alert', r.alert));
    // The probe rules are evaluated over every blackbox probe (the inverse of a probe page's rules).
    const probes = r.group === 'probes' ? ((data.monitoring || {}).blackbox || []).map((p) => index.get(key('probe', p.name))) : [];
    const terms = termsOf(data, index, e);
    const sameSeverity = all.filter((x) => x.severity === r.severity && x.group !== r.group);
    const facets = [index.get(key('facet', facetId('alert-group', r.group))), index.get(key('facet', facetId('severity', r.severity)))].filter(Boolean);
    return [
      { component: 'stats', items: [
        { value: hosts.length, label: hosts.length === 1 ? 'machine it watches' : 'machines it watches' },
        { value: services.length, label: services.length === 1 ? 'service it fires for' : 'services it fires for' },
        { value: probes.length, label: 'blackbox probes it covers' },
        { value: group.length + 1, label: `rules in ${r.group}` },
      ] },
      { component: 'facts', title: bit('Fakta', 'Facts'), rows: [[bl('Skupina', 'Group'), facetLink(index, 'alert-group', r.group)], [bl('Závažnost', 'Severity'), sev(r.severity, index)], [bl('Kdo se dozví', 'Who hears'), bl(SEVERITY_TEXT_CS[r.severity] || 'bez upozornění', SEVERITY_TEXT[r.severity] || 'no notification')], [bl('Souhrn', 'Summary'), biData(r.text, r.summary_cs)]] },
      relEgo(e, [...facets.map((x) => rel(x, x.facet.label.toLowerCase())), ...hosts.map((h) => rel(index.get(key('host', h.name)), 'watches')), ...services.map((x) => rel(x, 'fires for')), ...probes.map((x) => rel(x, 'covers')), ...terms.map((x) => rel(x, 'uses'))], bit('Jak se připojuje', 'How it connects')),
      { component: 'badges', title: bit('Stroje, které hlídá', 'Machines it watches'), items: hosts.map((h) => L(index, 'host', h.name)), empty: bl('Není pravidlo pro jednotlivý stroj: hlídá samotný stack.', 'Not a per-machine rule: it watches the stack itself.') },
      { component: 'table', title: bit('Služby, pro které se spouští', 'Services it fires for'), subtitle: bl('Odvozeno: služby, jejichž text jmenuje, per-service probe pravidla a pipeline pravidla pro monitorovací stack.', 'Derived: the services whose text it names, the per-service probe rules, and the pipeline rules for the monitoring stack.'), headers: ['Service', 'Runs on'],
        rows: services.map((x) => [entityLink(x), x.service.hosts.length ? join(x.service.hosts.map((h) => L(index, 'host', h)), ', ') : 'the monitoring stack']), empty: bl('Nespouští se pro žádnou službu.', 'It fires for no one service.') },
      { component: 'badges', title: bit('Blackbox sondy, které pokrývá', 'Blackbox probes it covers'), items: probes.map(entityLink), empty: bl('Není sondové pravidlo: nepokrývá žádnou blackbox sondu.', 'Not a probe rule: it covers no blackbox probe.') },
      { component: 'table', title: bit(`Další pravidla ve skupině ${r.group}`, `Other rules in ${r.group}`), headers: ['Rule', 'Severity', 'Summary'], rows: group.map((x) => [L(index, 'alert', x.alert), sev(x.severity, index), x.text]), empty: bl('Jediné pravidlo své skupiny.', 'The only rule of its group.') },
      { component: 'table', title: bit('Pravidla stejné závažnosti v jiných skupinách', 'Rules of the same severity in other groups'), sort: true, headers: ['Rule', 'Group', 'Summary'], rows: sameSeverity.map((x) => [L(index, 'alert', x.alert), facetLink(index, 'alert-group', x.group), x.text]), empty: bl(`Žádná jiná skupina nemá pravidlo ${r.severity}.`, `No other group has a ${r.severity} rule.`) },
      { component: 'badges', title: bit('Termíny slovníku, které používá', 'Glossary terms it uses'), items: terms.map(entityLink), empty: bl('Nepoužívá žádný termín slovníku.', 'It uses no glossary term.') },
      { component: 'actions', title: bit('V kontextu', 'See it in context'), items: [{ text: bl('Monitorovací pipeline', 'The monitoring pipeline'), href: pageHref('observability') }, { text: bl('Každé alertovací pravidlo', 'Every alert rule'), href: KIND.alert.index }] },
    ];
  },
  adr(e, data, index) {
    const a = e.adr;
    const all = data.adrs || [];
    const at = all.findIndex((x) => x.id === a.id);
    // The data does not say which round reviewed which decision, so the page never claims it.
    const rounds = (data.consensus || []).map((_c, i) => index.get(key('round', String(i + 1))));
    const cited = citedBy(data, index, key('adr', a.id));
    const terms = termsIn(data, e).map((t) => index.get(key('term', t.id)));
    const near = [all[at - 1], all[at + 1]].filter(Boolean).map((x) => index.get(key('adr', x.id)));
    return [
      { component: 'stats', items: [
        { value: near.length, label: near.length === 1 ? 'decision next to it' : 'decisions next to it' },
        { value: cited.length, label: cited.length === 1 ? 'glossary term points here' : 'glossary terms point here' },
        { value: terms.length, label: 'glossary terms its title uses' },
        { value: `${at + 1} of ${all.length}`, label: 'in the order of the decisions' },
      ] },
      { component: 'facts', title: bit('Fakta', 'Facts'), rows: [[bl('Číslo', 'Number'), a.id], [bl('Název', 'Title'), { aside: a.title }], [bl('Stav', 'Status'), a.status.replace(/;$/, '')]] },
      relEgo(e, [...near.map((x) => rel(x, 'next to')), ...terms.map((x) => rel(x, 'uses')), ...cited.map((x) => rel(x, 'cited by'))], bit('Jak se připojuje', 'How it connects')),
      { component: 'badges', title: bit('Proběhlá kola konsenzu', 'Consensus rounds held'), items: rounds.map((x, i) => L(index, 'round', x.id, `round ${i + 1}`)), empty: bl('Zatím žádné kolo.', 'No round yet.') },
      { component: 'badges', title: bit('Termíny slovníku, které sem míří', 'Glossary terms that point here'), items: cited.map(entityLink), empty: bl('Sem nemíří žádný termín slovníku.', 'No glossary term points here.') },
      { component: 'badges', title: bit('Termíny slovníku v jeho názvu', 'Glossary terms its title uses'), items: terms.map(entityLink), empty: bl('Jeho název nepoužívá žádný termín slovníku.', 'Its title uses no glossary term.') },
      { component: 'table', title: bit('Každé rozhodnutí, v pořadí', 'Every decision, in order'), headers: ['Number', 'Decision', 'Status'],
        rows: all.map((x) => [x.id === a.id ? { b: x.id } : L(index, 'adr', x.id, x.id), x.id === a.id ? { b: x.title } : L(index, 'adr', x.id, x.title), x.status.replace(/;$/, '')]), empty: bl('Žádné.', 'None.') },
      { component: 'actions', title: bit('V kontextu', 'See it in context'), items: [{ text: bl('Rozhodnutí a kola za nimi', 'Decisions and the rounds behind them'), href: pageHref('decisions') }, { text: bl('Každý záznam rozhodnutí', 'Every decision record'), href: KIND.adr.index }] },
    ];
  },
  round(e, data, index) {
    const pos = positioning(data);
    // The resolutions belong to the round whose folder the positioning came from (its date),
    // never to the round whose number happens to equal the review round inside that folder.
    const here = pos.date !== null && pos.date === e.round.date;
    const res = here ? pos.resolutions : [];
    // The inverse of a tool page's "Raised in".
    const tools = here ? pos.market.map((m) => index.get(key('tool', m.tool))) : [];
    return [
      { component: 'stats', items: [
        { value: e.round.resolutions, label: 'resolutions' },
        { value: e.round.voices.length, label: e.round.voices.length === 1 ? 'voice' : 'voices' },
        { value: tools.length, label: 'tools it raised' },
      ] },
      { component: 'facts', title: bit('Fakta', 'Facts'), rows: [[bl('Datum', 'Date'), e.round.date], [bl('Rozhodnutí', 'Resolutions'), String(e.round.resolutions)], [bl('Hlasy', 'Voices'), String(e.round.voices.length)]] },
      { component: 'table', title: bit('Hlasy', 'Voices'), headers: ['Voice', 'Verdicts'], rows: e.round.voices.map((v) => [v.kind, v.verdicts]), empty: bl('Žádné.', 'None.') },
      { component: 'table', title: bit('Co bylo dohodnuto a uděláno', 'What was agreed and done'), headers: ['#', 'Point', 'Status', 'Resolution'], rows: res.map((r) => [r.id, r.point, r.status, r.resolution]), empty: bl('Pro toto kolo nebyla publikována žádná rozhodnutí.', 'No resolutions published for this round.') },
      { component: 'badges', title: bit('Nástroje, které vyzdvihlo', 'Tools it raised'), items: tools.map((x) => ({ aside: entityLink(x) })), empty: bl('Pro toto kolo není zaznamenán žádný srovnávaný nástroj.', 'No compared tool is recorded for this round.') },
      // Every decision, not the reviewed ones: the data does not say which round reviewed which.
      { component: 'badges', title: bit('Každé rozhodnutí projektu', 'Every decision of the project'), items: (data.adrs || []).map((a) => ({ aside: L(index, 'adr', a.id, `ADR ${a.id}`) })), empty: bl('Žádné.', 'None.') },
    ];
  },
  tool(e, data, index) {
    const t = e.tool;
    const pos = positioning(data);
    const peers = pos.market.filter((m) => m.category === t.category && m.tool !== t.tool);
    const round = roundOf(data, index);
    const category = index.get(key('facet', facetId('tool-category', t.category)));
    const advantages = pos.advantages.filter((a) => a.voices.some((v) => t.voices.includes(v)));
    const terms = termsOf(data, index, e);
    return [
      { component: 'stats', items: [
        { value: peers.length + 1, label: `tools in ${t.category}` },
        { value: t.voices.length, label: t.voices.length === 1 ? 'voice raised it' : 'voices raised it' },
        { value: pos.market.length, label: 'tools compared in all' },
        { value: advantages.length, label: 'advantages of homenet the same voices named' },
      ] },
      { component: 'facts', title: bit('Fakta', 'Facts'), rows: [
        [bl('Kategorie', 'Category'), facetLink(index, 'tool-category', t.category)], [bl('Co umí lépe než homenet', 'What it does better than homenet'), biData(t.better, t.better_cs)], [bl('Navrhl', 'Raised by'), t.voices.join(', ')],
        [bl('Navrženo v', 'Raised in'), round ? entityLink(round) : '—'],
      ] },
      relEgo(e, [...(category ? [rel(category, 'category')] : []), ...peers.map((m) => rel(index.get(key('tool', m.tool)), 'same category')), ...(round ? [rel(round, 'raised in')] : []), ...terms.map((x) => rel(x, 'uses'))], bit('Jak se připojuje', 'How it connects')),
      { component: 'badges', title: bit(`Další nástroje v kategorii ${t.category}`, `Other tools in ${t.category}`), items: peers.map((m) => L(index, 'tool', m.tool)), empty: bl('Jediný nástroj své kategorie.', 'The only tool of its category.') },
      { component: 'table', title: bit('Kdo ho navrhl', 'Who raised it'), subtitle: bl('Každý hlas kola revize, který ho jmenoval, se všemi nástroji, které tento hlas jmenoval.', 'Each voice of the review round that named it, with every tool that voice named.'), headers: ['Voice', 'Tools it named'],
        rows: t.voices.map((v) => [v, join(pos.market.filter((m) => m.voices.includes(v)).map((m) => (m.tool === t.tool ? { b: m.tool } : L(index, 'tool', m.tool))), ', ')]), empty: bl('Žádný hlas není zaznamenán.', 'No voice is recorded.') },
      { component: 'table', title: bit('Co homenet umí lépe, jak to vidí tytéž hlasy', 'What homenet does better, as the same voices see it'), headers: ['Advantage', 'What it means'], rows: advantages.map((a) => [{ b: a.title }, a.text]), empty: bl('Tyto hlasy nejmenovaly žádnou výhodu homenetu.', 'Those voices named no advantage of homenet.') },
      { component: 'table', title: bit('Každá kategorie, srovnání', 'Every category, compared'), sort: true, headers: ['Category', 'How many', 'This one'], rows: pos.categories.map(({ key: c, value: n }) => [facetLink(index, 'tool-category', c), String(n), c === t.category ? 'its category' : '']), empty: bl('Žádná.', 'None.') },
      { component: 'badges', title: bit('Termíny slovníku, které používá', 'Glossary terms it uses'), items: terms.map(entityLink), empty: bl('Nepoužívá žádný termín slovníku.', 'It uses no glossary term.') },
      { component: 'actions', title: bit('V kontextu', 'See it in context'), items: [{ text: bl('Jak homenet obstojí ve srovnání', 'How homenet compares'), href: pageHref('compare') }, { text: bl('Každý srovnaný nástroj', 'Every tool compared'), href: KIND.tool.index }] },
    ];
  },
  probe(e, data, index) {
    const p = e.probe;
    const all = (data.monitoring || {}).blackbox || [];
    const rules = alertRules(data).rules.filter((r) => r.group === 'probes');
    const services = servicesWith(data, index, 'probes', key('probe', p.name));
    const runner = index.get(key('host', data.dns.resolvers[0]));
    const target = p.host ? index.get(key('host', p.host)) : null;
    // The probes that reach the same place: the same machine, or the same kind of place off the inventory.
    const siblings = all.filter((x) => x.name !== p.name && (p.host ? x.host === p.host : !x.host && x.local === p.local));
    const kindOf = index.get(key('facet', facetId('probe-kind', p.kind)));
    const terms = termsOf(data, index, e);
    return [
      { component: 'stats', items: [
        { value: rules.length, label: 'alert rules over it' },
        { value: services.length, label: services.length === 1 ? 'service it checks' : 'services it checks' },
        { value: siblings.length, label: 'other probes reach the same place' },
        { value: all.filter((x) => x.kind === p.kind).length, label: `${p.kind} probes in all` },
      ] },
      { component: 'facts', title: bit('Fakta', 'Facts'), rows: [
        [bl('Druh', 'Kind'), facetLink(index, 'probe-kind', p.kind)], [bl('Co očekává', 'What it expects'), p.check],
        [bl('Dosáhne na', 'Reaches'), target ? entityLink(target) : bl(probeTargetCs(p), probeTarget(p))],
        [bl('Smí pážovat', 'May page'), yn(p.pages)], [bl('Odklad než alertuje', 'Grace before it alerts'), p.grace || bl('žádný', 'none')],
        [bl('Běží z', 'Runs from'), [bl('blackbox exporteru na ', 'the blackbox exporter on '), entityLink(runner)]],
      ] },
      relEgo(e, [rel(runner, 'runs from'), ...(target ? [rel(target, 'reaches')] : []), ...(kindOf ? [rel(kindOf, 'kind')] : []), ...services.map((x) => rel(x, 'checks')), ...rules.map((r) => rel(index.get(key('alert', r.alert)), 'alerts')), ...terms.map((x) => rel(x, 'uses'))], bit('Jak se připojuje', 'How it connects')),
      { component: 'badges', title: bit('Služby, které kontroluje', 'Services it checks'), items: services.map(entityLink), empty: bl('Nekontroluje žádnou službu z inventáře.', 'It checks no service of the inventory.') },
      { component: 'table', title: bit('Alertová pravidla nad sondami', 'Alert rules over the probes'), headers: ['Rule', 'Severity', 'Summary'], rows: rules.map((r) => [L(index, 'alert', r.alert), sev(r.severity, index), r.text]), empty: bl('Žádné pravidlo sondy nejmenuje.', 'No rule names the probes.') },
      { component: 'table', title: target ? bit(`Další sondy, které dosáhnou na ${p.host}`, `Other probes that reach ${p.host}`) : bit('Další sondy na stejný druh místa', 'Other probes of the same kind of place'), sort: true, headers: ['Probe', 'Kind', 'Expects', 'May page'],
        rows: siblings.map((x) => [L(index, 'probe', x.name), facetLink(index, 'probe-kind', x.kind), x.check, yes(x.pages)]), empty: bl('Žádná jiná sonda na ni nedosáhne.', 'No other probe reaches it.') },
      ...(target ? rttBars(data, index, [p.host], p.host) : []),
      { component: 'badges', title: bit('Slovníkové pojmy, které používá', 'Glossary terms it uses'), items: terms.map(entityLink), empty: bl('Nepoužívá žádný slovníkový pojem.', 'It uses no glossary term.') },
      { component: 'actions', title: bit('V souvislostech', 'See it in context'), items: [
        { text: bl('Monitorovací pipeline', 'The monitoring pipeline'), href: pageHref('observability') },
        { text: bl('Všechny sondy', 'Every probe'), href: KIND.probe.index },
      ] },
    ];
  },
  watchdog(e, data, index) {
    const w = e.watchdog;
    const obs = data.observability || {};
    const others = (obs.watchdogs || []).filter((h) => h !== w.host);
    // What it stands behind: the alert pipeline's own rules and the monitoring stack's services.
    const pipeline = alertRules(data).rules.filter((r) => r.group === 'pipeline');
    const stack = (obs.services || []).map((s) => index.get(key('service', s.name))).filter(Boolean);
    const host = index.get(key('host', w.host));
    const watched = index.get(key('host', w.watches));
    const terms = termsOf(data, index, e);
    return [
      { component: 'stats', items: [
        { value: others.length + 1, label: 'watchdogs in all' },
        { value: pipeline.length, label: 'alert rules of the pipeline it checks' },
        { value: stack.length, label: 'services of the stack it stands behind' },
        { value: alertsFor(data, w.host).length, label: `alert rules can fire for ${w.host}` },
      ] },
      { component: 'facts', title: bit('Fakta', 'Facts'), rows: [
        [bl('Běží na', 'Runs on'), entityLink(host)], [bl('Běhové prostředí', 'Runtime'), w.runtime || '—'], [bl('Hlídá', 'Watches'), entityLink(watched)],
        [bl('Pážuje', 'Pages'), bl('sám, rovnou na telefon, po pěti tichých minutách nebo třech selhaných kontrolách v řadě', 'by itself, straight to the phone, after five silent minutes or three failed checks in a row')],
      ] },
      relEgo(e, [rel(host, 'runs on'), rel(watched, 'watches'), ...others.map((h) => rel(index.get(key('watchdog', h)), 'checks')), ...pipeline.map((r) => rel(index.get(key('alert', r.alert)), 'proves')), ...stack.map((x) => rel(x, 'stands behind')), ...terms.map((x) => rel(x, 'uses'))], bit('Jak se připojuje', 'How it connects')),
      { component: 'badges', title: bit('Ostatní hlídače, které kontroluje', 'The other watchdogs it checks'), items: others.map((h) => L(index, 'watchdog', h, `on ${h}`)), empty: bl('Jediný hlídač.', 'The only watchdog.') },
      { component: 'table', title: bit('Alertová pravidla pipeline, která kontroluje', 'Alert rules of the pipeline it checks'), subtitle: bl('Odvozeno: pravidla skupiny pipeline, od kterých hlídač slyší nebo je zmešká.', 'Derived: the rules of the pipeline group, which the watchdog hears from or misses.'), headers: ['Rule', 'Severity', 'Summary'], rows: pipeline.map((r) => [L(index, 'alert', r.alert), sev(r.severity, index), r.text]), empty: bl('Pipeline nemá žádné pravidlo.', 'The pipeline has no rule.') },
      { component: 'badges', title: bit('Monitorovací stack, za kterým stojí', 'The monitoring stack it stands behind'), items: stack.map(entityLink), empty: bl('Žádný monitorovací stack není deklarován.', 'No monitoring stack is declared.') },
      ...rttBars(data, index, [w.host], w.host),
      { component: 'badges', title: bit('Slovníkové pojmy, které používá', 'Glossary terms it uses'), items: terms.map(entityLink), empty: bl('Nepoužívá žádný slovníkový pojem.', 'It uses no glossary term.') },
      { component: 'actions', title: bit('V souvislostech', 'See it in context'), items: [
        { text: bl('Rozbij pipeline v simulátoru', 'Break the pipeline in the simulator'), href: pageHref('observability') },
        { text: bl('Všechny hlídače', 'Every watchdog'), href: KIND.watchdog.index },
      ] },
    ];
  },
  'dns-view'(e, data, index) {
    const v = e.view;
    const asker = v.clients[0];
    const rows = asker ? data.hosts.map((t) => {
      const a = dnsAnswer(data, { client: asker, target: t.name });
      return [L(index, 'host', t.name), { code: a.fqdn }, a.answer, a.via ? [bl('přes ', 'through '), L(index, 'host', a.via)] : '—'];
    }) : [];
    return [
      { component: 'facts', title: bit('Fakta', 'Facts'), rows: [
        [bl('Zóna', 'Zone'), { code: v.zone }], [bl('Odpovídá', 'Answered by'), join(v.resolvers.map((r) => L(index, 'host', r)), ', ')],
        [bl('Stroje, které se v něm ptají', 'Machines that ask in it'), String(v.clients.length)],
        [bl('Ostatní pohledy', 'Other views'), join((data.dns.views || []).filter((x) => x !== v.name).map((x) => L(index, 'dns-view', x)), ', ')],
      ] },
      { component: 'badges', title: bit('Stroje, které se ptají v tomto pohledu', 'Machines that ask in this view'), items: v.clients.map((h) => L(index, 'host', h)), empty: bl('V tomto pohledu se neptá žádný stroj.', 'No machine asks in this view.') },
      { component: 'table', title: asker ? bit(`Čím je každé jméno zodpovězeno, ptá se ${asker}`, `What each name is answered with, asked by ${asker}`) : bit('Čím je každé jméno zodpovězeno', 'What each name is answered with'), sort: true, headers: ['Machine', 'Name', 'Answer', 'Reached'], rows, empty: bl('V tomto pohledu se neptá žádný stroj.', 'No machine asks in this view.') },
      { component: 'actions', title: bit('V souvislostech', 'See it in context'), items: [
        { text: bl('Zeptej se v DNS simulátoru', 'Ask it in the DNS simulator'), href: pageHref('dns', { client: asker }) },
        { text: bl('Všechny DNS pohledy', 'Every DNS view'), href: KIND['dns-view'].index },
      ] },
    ];
  },
  term(e, data, index) {
    const t = e.term;
    const see = seeOf(index, t);
    const by = citedBy(data, index, key('term', t.id));
    const mentions = mentionsOf(index, t);
    return [
      { component: 'facts', title: bit('Definice', 'Definition'), rows: [[bl('Termín', 'Term'), { b: t.term }], [bl('Také zvaný', 'Also called'), t.aliases.length ? t.aliases.join(', ') : '—'], [bl('Co znamená', 'What it means'), biData(t.definition, t.definition_cs)], [bl('Zmíněn na', 'Mentioned on'), plural(mentions.length, 'page')]] },
      relEgo(e, [...see.map((x) => rel(x, 'see')), ...by.map((x) => rel(x, 'cited by'))], bit('Jak se připojuje', 'How it connects')),
      { component: 'badges', title: bit('Vysvětleno na', 'Explained by'), items: see.map(entityLink), empty: bl('Žádná stránka jej dále nevysvětluje.', 'No page explains it further.') },
      { component: 'badges', title: bit('Termíny, které sem míří', 'Terms that point here'), items: by.map(entityLink), empty: bl('Žádný jiný termín sem nemíří.', 'No other term points here.') },
      { component: 'table', title: bit('Zmíněno na', 'Mentioned in'), subtitle: bl('Odvozeno: každá stránka, jejíž text používá termín nebo některé z jeho dalších jmen.', 'Derived: every page whose text uses the term or one of its other names.'), search: true, sort: true, id: 'mentions', headers: ['Page', 'Kind'], rows: mentions.map((x) => [entityLink(x), KIND[x.kind].label]), empty: bl('Zatím jej nezmiňuje žádná stránka.', 'No page mentions it yet.') },
      { component: 'actions', title: bit('V kontextu', 'See it in context'), items: [{ text: bl('Celý slovník', 'The whole glossary'), href: KIND.term.index }, { text: bl('Každý dokument', 'Every document'), href: KIND.doc.index }] },
    ];
  },
  rule(e, data, index) {
    const ru = e.rule;
    const on = ru.depends_on.map((d) => index.get(key('rule', d))).filter(Boolean);
    const by = (data.rules || []).filter((x) => x.depends_on.includes(ru.id)).map((x) => index.get(key('rule', x.id)));
    const terms = termsIn(data, e).map((t) => index.get(key('term', t.id)));
    const recipes = recipesIn(data, `${ru.statement} ${ru.description}`).map((n) => index.get(key('recipe', n)));
    const cited = citedBy(data, index, key('rule', ru.id));
    return [
      // The class, source and status are rule data (English labels and codes); set them aside with
      // the verbatim statement and rationale, so the page is judged on its bilingual chrome.
      { component: 'facts', title: bit('Pravidlo', 'The rule'), rows: [
        ['Id', { code: ru.id }], [bl('Třída', 'Class'), { aside: ruleClass(index, ru.class) }],
        [bl('Odkud', 'From'), { aside: facetLink(index, 'rule-source', ru.source, ru.source === 'project' ? 'this repository' : ru.source === 'fleet' ? "the owner's fleet pack" : "Majordomus's own rules") }],
        [bl('Stav', 'Status'), { aside: ru.status }], [bl('Co vyžaduje', 'What it requires'), { aside: ru.statement || '—' }], [bl('Proč', 'Why'), { aside: ru.description || '—' }],
      ] },
      relEgo(e, [...on.map((x) => rel(x, 'builds on')), ...by.map((x) => rel(x, 'needed by')), ...recipes.map((x) => rel(x, 'runs')), ...terms.map((x) => rel(x, 'uses'))], bit('Vztahy', 'Relations')),
      { component: 'table', title: bit('Na čem staví a co staví na něm', 'What it builds on, and what builds on it'), headers: ['Rule', 'Relation', 'Class'], rows: [...on.map((x) => [entityLink(x), 'builds on', ruleClass(index, x.rule.class)]), ...by.map((x) => [entityLink(x), 'needed by', ruleClass(index, x.rule.class)])], empty: bl('Stojí samostatně: nestaví na žádném pravidle a žádné nestaví na něm.', 'It stands alone: no rule it builds on, none that builds on it.') },
      { component: 'badges', title: bit('Recepty, které jmenuje', 'Recipes it names'), items: recipes.map((x) => ({ aside: entityLink(x) })), empty: bl('Nejmenuje žádný recept.', 'It names no recipe.') },
      { component: 'badges', title: bit('Termíny, které používá', 'Terms it uses'), items: [...new Set([...terms, ...cited])].map((x) => ({ aside: entityLink(x) })), empty: bl('Žádný termín slovníku.', 'No glossary term.') },
      { component: 'badges', title: bit('Štítky', 'Tags'), items: ru.tags.map((t) => ({ aside: facetLink(index, 'rule-tag', t) })), empty: bl('Bez štítků.', 'No tags.') },
      { component: 'actions', title: bit('V kontextu', 'See it in context'), items: [{ text: bl('Každé pravidlo jako graf', 'Every rule, as a graph'), href: KIND.rule.index }, { text: bl('Jak nástroje zapadají', 'How the tools fit'), href: pageHref('tooling') }] },
    ];
  },
  recipe(e, data, index) {
    const rc = e.recipe;
    const R = (n) => index.get(key('recipe', n));
    const all = data.recipes || [];
    const neededBy = all.filter((x) => x.deps.includes(rc.name)).map((x) => R(x.name));
    const calledBy = all.filter((x) => x.calls.includes(rc.name)).map((x) => R(x.name));
    const rules = (data.rules || []).filter((x) => recipesIn(data, `${x.statement} ${x.description}`).includes(rc.name)).map((x) => index.get(key('rule', x.id)));
    const terms = [...new Set([...termsIn(data, e).map((t) => index.get(key('term', t.id))), ...citedBy(data, index, key('recipe', rc.name))])];
    const group = all.filter((x) => x.group === rc.group && x.name !== rc.name).map((x) => R(x.name));
    // The documents (and pages) that tell a reader to run it.
    const runs = [...index.values()].filter((x) => x.kind === 'doc' && recipesIn(data, x.text).includes(rc.name));
    return [
      { component: 'stats', items: [
        { value: rc.deps.length + rc.calls.length, label: 'recipes it runs' },
        { value: neededBy.length + calledBy.length, label: 'recipes run it' },
        { value: rules.length, label: rules.length === 1 ? 'rule names it' : 'rules name it' },
        { value: runs.length, label: runs.length === 1 ? 'document tells you to run it' : 'documents tell you to run it' },
      ] },
      { component: 'facts', title: bit('Recept', 'The recipe'), rows: [
        [bl('Spustit', 'Run it'), { code: ['just', rc.name, ...rc.params.map((p) => `<${p.replace(/^[+*$]+/, '')}>`)].join(' ') }],
        [bl('Co dělá', 'What it does'), { aside: rc.doc || '—' }], [bl('Skupina', 'Group'), facetLink(index, 'recipe-group', rc.group)],
        [bl('Parametry', 'Parameters'), rc.params.length ? rc.params.join(', ') : bl('žádné', 'none')],
        [bl('Spouští nejdřív', 'Runs first'), rc.deps.length ? join(rc.deps.map((d) => entityLink(R(d))), ', ') : bl('nic', 'nothing')],
      ] },
      relEgo(e, [...[index.get(key('facet', facetId('recipe-group', rc.group)))].filter(Boolean).map((x) => rel(x, 'group')), ...rc.deps.map((d) => rel(R(d), 'needs')), ...rc.calls.map((c) => rel(R(c), 'calls')), ...neededBy.map((x) => rel(x, 'needed by')), ...calledBy.map((x) => rel(x, 'called by')), ...rules.map((x) => rel(x, 'named by'))], bit('Vztahy', 'Relations')),
      { component: 'table', title: bit('Jak se připojuje', 'How it connects'), headers: ['Recipe', 'Relation'], rows: [
        ...rc.deps.map((d) => [entityLink(R(d)), 'runs first (a dependency)']), ...rc.calls.map((c) => [entityLink(R(c)), 'its body calls it']),
        ...neededBy.map((x) => [entityLink(x), 'needs this one first']), ...calledBy.map((x) => [entityLink(x), 'calls this one']),
      ], empty: bl('Stojí samostatně: žádná závislost ani volání v žádném směru.', 'It stands alone: no dependency and no call either way.') },
      { component: 'badges', title: bit('Pravidla, která jej jmenují', 'Rules that name it'), items: rules.map(entityLink), empty: bl('Nejmenuje jej žádné pravidlo.', 'No rule names it.') },
      { component: 'badges', title: bit('Termíny', 'Terms'), items: terms.map(entityLink), empty: bl('Žádný termín slovníku.', 'No glossary term.') },
      { component: 'badges', title: bit(`Další recepty ve skupině ${rc.group}`, `Other recipes in ${rc.group}`), items: group.map(entityLink), empty: bl('Jediný recept své skupiny.', 'The only recipe of its group.') },
      { component: 'table', title: bit('Dokumenty, které říkají, že jej máš spustit', 'Documents that tell you to run it'), subtitle: bl(`Odvozeno: každý publikovaný dokument, jehož text říká just ${rc.name}.`, `Derived: every published document whose text says just ${rc.name}.`), sort: true, headers: ['Document', 'File'], rows: runs.map((x) => [entityLink(x), { code: x.doc.path }]), empty: bl('Zatím jej žádný dokument nejmenuje.', 'No document names it yet.') },
      { component: 'table', title: bit('Každá skupina receptů', 'Every recipe group'), sort: true, headers: ['Group', 'How many', 'This one'],
        rows: [...new Set(all.map((x) => x.group))].sort().map((g) => [facetLink(index, 'recipe-group', g), String(all.filter((x) => x.group === g).length), g === rc.group ? 'its group' : '']), empty: bl('Žádné.', 'None.') },
      { component: 'actions', title: bit('V kontextu', 'See it in context'), items: [{ text: bl('Každý recept jako graf', 'Every recipe, as a graph'), href: KIND.recipe.index }, { text: bl('Jak nástroje zapadají', 'How the tools fit'), href: pageHref('tooling') }] },
    ];
  },
  facet(e, data, index) {
    const fc = e.facet;
    const f = FACETS.find((x) => x.id === fc.family);
    const k = KIND[fc.of];
    const noun = k.label.toLowerCase();
    const members = fc.members.map((m) => index.get(m));
    const total = [...index.values()].filter((x) => x.kind === fc.of).length;
    const siblings = [...index.values()].filter((x) => x.kind === 'facet' && x.facet.family === fc.family && x.id !== e.id);
    const terms = [...new Map(members.flatMap((m) => termsIn(data, m)).map((t) => [t.id, t])).values()].map((t) => index.get(key('term', t.id)));
    // The values of the kind's other facets that the members carry: what else they share.
    const shared = FACETS.filter((g) => g.of === fc.of && g.id !== fc.family)
      .map((g) => ({ g, vs: [...new Set(members.flatMap((m) => g.values(m).filter(Boolean)))].sort() }))
      .filter((x) => x.vs.length);
    const sub = RELATION_KINDS.includes(fc.of) ? relationSubgraph(data, index, fc.of, members.map((m) => m.id), `How its ${many(noun)} relate`) : null;
    return [
      { component: 'stats', items: [
        { value: members.length, label: `${members.length === 1 ? noun : many(noun)} with this value` },
        { value: `${Math.round((100 * members.length) / total)} %`, label: `of the ${total} ${many(noun)}` },
        { value: siblings.length + 1, label: `values of the ${f.label.toLowerCase()}` },
        { value: terms.length, label: 'glossary terms they use' },
      ] },
      { component: 'facts', title: bit('Co to je', 'What it is'), rows: [
        [bl('Faseta', 'Facet'), bl(f.labelCs, f.label)], [bl('Hodnota', 'Value'), { b: fc.value }], [bl('Seskupuje', 'Groups'), { link: k.index, text: k.plural }],
        [bl('Odkud hodnota pochází', 'Where the value comes from'), bl(`Odvozeno z ${f.fromCs}.`, `Derived from ${f.from}.`)],
        [bl('Další hodnoty faset, které nesou', 'Other facet values they carry'), String(shared.reduce((n, x) => n + x.vs.length, 0))],
      ] },
      sub && sub.edges.length ? sub : relEgo(e, members.map((m) => rel(m, 'member')), bit(`Jeho ${k.pluralCs.toLowerCase()}`, `Its ${many(noun)}`)),
      { ...catalogue(index, fc.of, (x) => fc.members.includes(key(x.kind, x.id)), data.glossary || []), id: 'members', title: bit(`${k.pluralCs} s touto hodnotou`, `The ${many(noun)} with this ${f.label.toLowerCase()}`) },
      // The shared facet values and the sibling-value badges are entity data (names, tags, codes),
      // English on purpose; set them aside so the facet page is judged on its bilingual chrome.
      ...(shared.length ? [{ component: 'facts', title: bit('Co dalšího sdílejí', 'What else they share'), rows: shared.map((x) => [bl(x.g.labelCs, x.g.label), { aside: join(x.vs.map((v) => facetLink(index, x.g.id, v)), ', ') }]) }] : []),
      { component: 'badges', title: bit(`Každá ${f.labelCs.toLowerCase()}`, `Every ${f.label.toLowerCase()}`), items: [e, ...siblings].sort((a, b) => a.facet.value.localeCompare(b.facet.value)).map((x) => ({ aside: x === e ? { b: `${x.facet.value} (${x.facet.members.length})` } : { link: x.file, text: `${x.facet.value} (${x.facet.members.length})`, entity: key('facet', x.id) } })) },
      { component: 'badges', title: bit('Termíny slovníku, které používají', 'Glossary terms they use'), items: terms.map(entityLink), empty: bl('Nepoužívají žádný termín slovníku.', 'They use no glossary term.') },
      { component: 'actions', title: bit('V kontextu', 'See it in context'), items: [{ text: bl(`Všechny ${k.pluralCs.toLowerCase()}`, `Every one of the ${k.plural.toLowerCase()}`), href: k.index }, { text: bl('Každá faseta', 'Every facet'), href: KIND.facet.index }] },
    ];
  },
  repo(e, data, index, eco) {
    const r = e.repo;
    const repos = eco.repos || [];
    const rels = (eco.relations || []).filter((x) => x.from === r.name || x.to === r.name);
    const topics = r.topics || [];
    const R = (n) => index.get(key('repo', n));
    const peers = (f) => repos.filter((x) => x.name !== r.name && f(x)).map((x) => R(x.name));
    const sharing = peers((x) => (x.topics || []).some((t) => topics.includes(t)));
    const sameForge = peers((x) => x.host === r.host);
    const sameLanguage = r.language ? peers((x) => x.language === r.language) : [];
    const mentions = mentionedIn(index, e, [r.name]).filter((x) => x.kind !== 'repo');
    const facets = [['forge', r.host], ['language', r.language], ...topics.map((t) => ['topic', t])]
      .map(([f, v]) => index.get(key('facet', facetId(f, v)))).filter(Boolean);
    const other = (x) => (x.from === r.name ? x.to : x.from);
    const terms = termsOf(data, index, e);
    return [
      { component: 'stats', items: [
        { value: rels.length, label: rels.length === 1 ? 'reviewed relation' : 'reviewed relations' },
        { value: topics.length, label: topics.length === 1 ? 'topic' : 'topics' },
        { value: sharing.length, label: 'repositories share a topic' },
        { value: mentions.length, label: mentions.length === 1 ? 'page mentions it' : 'pages mention it' },
      ] },
      // The host, language and URLs are repository data (names and addresses), English on purpose;
      // set the values aside so the page is judged on its bilingual chrome, like the facet pages.
      { component: 'facts', title: bit('Fakta', 'Facts'), rows: [[bl('Hostitel', 'Host'), { aside: facetLink(index, 'forge', r.host) }], [bl('Jazyk', 'Language'), { aside: facetLink(index, 'language', r.language) }], [bl('Pod dohledem Majordoma', 'Supervised by Majordomus'), yn(r.supervised)], [bl('Zdroj', 'Source'), { aside: { link: r.url, text: r.url.replace('https://', '') } }], [bl('Web', 'Site'), r.pages ? { aside: { link: r.pages, text: r.pages.replace('https://', '') } } : '—']] },
      relEgo(e, [...facets.map((x) => rel(x, x.facet.label.toLowerCase())), ...rels.filter((x) => R(other(x))).map((x) => rel(R(other(x)), x.kind)), ...mentions.filter((x) => x.kind === 'doc').map((x) => rel(x, 'mentioned in')), ...terms.map((x) => rel(x, 'term'))], bit('Jak se připojuje', 'How it connects')),
      { component: 'badges', title: bit('Témata', 'Topics'), items: topics.map((t) => ({ aside: facetLink(index, 'topic', t) })), empty: bl('Žádná témata.', 'No topics.') },
      { component: 'table', title: bit('Vztahy', 'Relations'), headers: ['From', 'Relation', 'To', 'Why'], rows: rels.map((x) => [L(index, 'repo', x.from), x.kind, L(index, 'repo', x.to), x.why || '']), empty: bl('Žádný posouzený vztah.', 'No reviewed relation.') },
      { component: 'table', title: bit('Repozitáře sdílející téma', 'Repositories that share a topic'), sort: true, headers: ['Repository', 'Shared topics', 'Language'],
        rows: sharing.map((x) => [entityLink(x), join((x.repo.topics || []).filter((t) => topics.includes(t)).map((t) => facetLink(index, 'topic', t)), ', '), facetLink(index, 'language', x.repo.language)]), empty: bl('Žádný jiný repozitář nesdílí téma.', 'No other repository shares a topic.') },
      { component: 'badges', title: bit(`Další repozitáře na ${r.host}`, `Other repositories on ${r.host}`), items: sameForge.map((x) => ({ aside: entityLink(x) })), empty: bl(`Jediný repozitář na ${r.host}.`, `The only repository on ${r.host}.`) },
      { component: 'badges', title: r.language ? bit(`Další repozitáře v ${r.language}`, `Other repositories in ${r.language}`) : bit('Další repozitáře v jeho jazyce', 'Other repositories in its language'), items: sameLanguage.map((x) => ({ aside: entityLink(x) })), empty: r.language ? bl(`Jediný repozitář v ${r.language}.`, `The only repository in ${r.language}.`) : bl('Jeho forge neuvádí žádný jazyk.', 'Its forge reports no language.') },
      mentionTable(mentions, bl(`Odvozeno: každá stránka, jejíž text jmenuje ${r.name}.`, `Derived: every page whose text names ${r.name}.`)),
      { component: 'badges', title: bit('Termíny slovníku', 'Glossary terms'), items: terms.map((x) => ({ aside: entityLink(x) })), empty: bl('Žádný termín slovníku jej nejmenuje.', 'No glossary term names it.') },
      { component: 'actions', title: bit('V kontextu', 'See it in context'), items: [{ text: bl('Ekosystém', 'The ecosystem'), href: pageHref('ecosystem') }, { text: bl('Každý repozitář', 'Every repository'), href: KIND.repo.index }] },
    ];
  },
};

// A column of prose (a summary, a description): its glossary terms link at their first mention.
const PROSE = 'prose';

// The catalogue page of a kind: one Flowbite Pro table, searchable and sortable.
export const COLUMNS = {
  host: [['Machine', (e, i) => L(i, 'host', e.id)], ['Role', (e, i) => L(i, 'role', e.host.role)], ['OS', (e, i) => facetLink(i, 'os', e.host.os)], ['Attached by', (e, i) => facetLink(i, 'attachment', e.host.attachment)], ['Tailnet', (e) => yes(e.host.tailnet)], ['How many services', (e) => String((e.host.services || []).length)]],
  link: [['Link', (e, i) => L(i, 'link', e.id, e.title)], ['Kind', (e, i) => L(i, 'kind', e.link.kind)], ['Cost', (e) => String(e.link.cost)]],
  service: [['Service', (e, i) => L(i, 'service', e.id)], ['Runs on', (e) => (e.service.hosts.length ? e.service.hosts.join(', ') : 'the monitoring stack')], ['Version', (e) => (e.service.stack ? e.service.stack.version : '—')]],
  alert: [['Rule', (e, i) => L(i, 'alert', e.id)], ['Group', (e, i) => facetLink(i, 'alert-group', e.rule.group)], ['Severity', (e, i) => sev(e.rule.severity, i)], ['Summary', (e) => e.rule.text, PROSE]],
  adr: [['Decision', (e, i) => L(i, 'adr', e.id, e.title)], ['Status', (e) => e.adr.status]],
  round: [['Round', (e, i) => L(i, 'round', e.id, e.title)], ['Resolutions', (e) => String(e.round.resolutions)], ['Voices', (e) => String(e.round.voices.length)]],
  tool: [['Tool', (e, i) => L(i, 'tool', e.id)], ['Category', (e, i) => facetLink(i, 'tool-category', e.tool.category)], ['What it does better', (e) => e.tool.better, PROSE]],
  repo: [['Repository', (e, i) => L(i, 'repo', e.id)], ['Language', (e, i) => facetLink(i, 'language', e.repo.language)], ['Host', (e, i) => facetLink(i, 'forge', e.repo.host)], ['What it is', (e) => e.lead, PROSE]],
  role: [['Role', (e, i) => L(i, 'role', e.id)], ['What it is', (e) => e.lead, PROSE]],
  kind: [['Kind', (e, i) => L(i, 'kind', e.id)], ['Cost', (e) => String(e.linkKind.cost)], ['Links', (e) => String(e.linkKind.links)]],
  port: [['Port', (e, i) => L(i, 'port', e.id, e.title)], ['Machines', (e) => String(e.port.hosts.length)], ['Open on', (e, i) => join(e.port.hosts.map((h) => L(i, 'host', h)), ', ')]],
  node: [['Node', (e, i) => L(i, 'node', e.id)], ['What it is', (e) => e.lead, PROSE]],
  probe: [['Probe', (e, i) => L(i, 'probe', e.id)], ['Kind', (e, i) => facetLink(i, 'probe-kind', e.probe.kind)], ['Expects', (e) => e.probe.check], ['Reaches', (e, i) => (e.probe.host ? L(i, 'host', e.probe.host) : probeTarget(e.probe))], ['May page', (e) => yes(e.probe.pages)]],
  watchdog: [['Watchdog', (e, i) => L(i, 'watchdog', e.id, e.title)], ['Runtime', (e) => e.watchdog.runtime || '—'], ['Watches', (e, i) => L(i, 'host', e.watchdog.watches)]],
  'dns-view': [['View', (e, i) => L(i, 'dns-view', e.id, e.title)], ['Machines that ask in it', (e) => String(e.view.clients.length)], ['What it is', (e) => e.lead, PROSE]],
  term: [['Term', (e, i) => L(i, 'term', e.id, e.title)], ['Also called', (e) => e.term.aliases.join(', ')], ['What it means', (e) => e.term.definition, PROSE]],
  rule: [['Rule', (e, i) => L(i, 'rule', e.id, e.title)], ['Id', (e) => ({ code: e.id })], ['Class', (e, i) => ruleClass(i, e.rule.class)], ['From', (e, i) => facetLink(i, 'rule-source', e.rule.source)], ['Builds on', (e) => String(e.rule.depends_on.length)]],
  recipe: [['Recipe', (e, i) => L(i, 'recipe', e.id, e.title)], ['Group', (e, i) => facetLink(i, 'recipe-group', e.recipe.group)], ['What it does', (e) => e.recipe.doc, PROSE], ['Runs first', (e, i) => join(e.recipe.deps.map((d) => L(i, 'recipe', d)), ', ')]],
  doc: [['Document', (e, i) => L(i, 'doc', e.id, e.title)], ['File', (e) => ({ code: e.doc.path })], ['What it is', (e) => e.doc.description, PROSE], ['For', (e) => e.doc.audience]],
  facet: [['Facet', (e, i) => L(i, 'facet', e.id, e.title)], ['Family', (e) => e.facet.label], ['Groups', (e) => ({ link: KIND[e.facet.of].index, text: KIND[e.facet.of].plural })], ['Members', (e) => String(e.facet.members.length)]],
};

// `keep` narrows the rows (the documents' catalogue is one table per section); `glossary` links
// the terms of the prose columns, each at its first mention in its cell (never a term's own row).
export function catalogue(index, kind, keep = (_e) => true, glossary = []) {
  const cols = COLUMNS[kind];
  const rows = [...index.values()].filter((e) => e.kind === kind && keep(e));
  const cell = (e, [, f, type]) => {
    const v = f(e, index);
    return type === PROSE && typeof v === 'string' ? withTerms(v, glossary, e.kind === 'term' ? e.id : undefined) : v;
  };
  return { component: 'table', search: true, sort: true, id: `catalogue-${kind}`, headers: cols.map(([h]) => h), rows: rows.map((e) => cols.map((c) => cell(e, c))), empty: 'None.' };
}

export { SEVERITY_TEXT };
