// The site's own registry, shared by the Next.js app, the build script, the README generators
// and the API: the story pages and their sidebar groups, the public addresses, and the route
// table that maps every exported X.html file to what it shows. Pure; runs in Node and the browser.
import { countBy, plural } from './model.mjs';
import { KINDS } from './routes.mjs';
import { PAGES_URL, REPO_URL } from './deploy.mjs';
// links.mjs imports this module too; siteUrl is a function declaration, so the cycle is safe.
import { siteUrl } from './links.mjs';

// Re-exported for the components that read them here; the values live in deploy.mjs.
export { PAGES_URL, REPO_URL };
export const INSTALL = `curl -fsSL ${siteUrl('install.sh')} | sh`;

// The story pages, the one page registry. `id` names the page component (STORY in
// components/pages/resolve.tsx) and its icon (components/ui/Icon.tsx); `group` is its sidebar
// group (GROUPS below is derived); `header: false` leaves out the page header, for a page whose
// own hero carries the h1 (the overview). A unit test refuses an id without a component or icon.
export const PAGES = [
  { id: 'overview', group: 'Explore', header: false, file: 'index.html', title: 'Přehled / Overview', lead: 'Co je homenet a jak se udržuje. / What homenet is and how it is kept.' },
  { id: 'network', group: 'Explore', file: 'network.html', title: 'Síť / Network', lead: 'Každý stroj a každý spoj jako graf, který lze filtrovat. / Every machine and every link, as a graph you can filter.' },
  { id: 'topology', group: 'Explore', file: 'topology.html', title: 'Topologie / Topology', lead: 'Síť podle hop stupně — jak daleko od okraje sítě každý stroj leží, s trasami od algoglyphu. / The network by hop grade — how far from the edge each machine sits, with routes from algoglyph.' },
  { id: 'measured', group: 'Explore', file: 'measured.html', title: 'Měřeno / Measured', lead: 'Co jádro vidí přes nmap, traceroute a fping: dosažitelnost, skoky, otevřené porty a systém každého stroje. / What the core sees with nmap, traceroute and fping: reachability, hops, open ports and each machine\'s system.' },
  { id: 'dns', group: 'Explore', file: 'dns.html', title: 'DNS', lead: 'Jedno jméno na stroj, odpovězené jinak doma a jinak venku. / One name per machine, answered differently at home and away.' },
  { id: 'observability', group: 'Explore', file: 'observability.html', title: 'Pozorovatelnost / Observability', lead: 'Co se měří, kam to teče a koho to vzbudí. / What is measured, where it goes, and who gets woken up.' },
  { id: 'decisions', group: 'Why it is so', file: 'decisions.html', title: 'Rozhodnutí / Decisions', lead: 'Architektonická rozhodnutí a konsenzuální kola, která je utvářela. / Architecture decisions and the consensus rounds that shaped them.' },
  { id: 'tooling', group: 'Why it is so', file: 'tooling.html', title: 'Nástroje / Tooling', lead: 'Majordomus, algoglyph a revizní smyčka. / Majordomus, algoglyph and the review loop.' },
  { id: 'compare', group: 'Why it is so', file: 'compare.html', title: 'Jak obstojí / How it compares', lead: 'Kde homenet stojí mezi nástroji, které řeší tytéž problémy, a co si nenárokuje. / Where homenet stands among the tools that solve the same problems, and what it does not claim.' },
  { id: 'ecosystem', group: 'Why it is so', file: 'ecosystem.html', title: 'Ekosystém / Ecosystem', lead: 'homenet mezi příbuznými veřejnými projekty vlastníka. / homenet among the owner\'s related public projects.' },
  { id: 'install', group: 'Join and integrate', file: 'install.html', title: 'Instalace / Install, join', lead: 'Jak se nový stroj připojí k homenetu a co dostane od Majordomus hubu. / How a new machine joins homenet, and what it gets from the Majordomus hub.' },
  { id: 'api', group: 'Join and integrate', file: 'api.html', title: 'API & MCP', lead: 'Tatáž data pro programy a AI agenty: JSON API, OpenAPI, llms.txt a MCP server. / The same data for programs and AI agents: a JSON API, OpenAPI, llms.txt and an MCP server.' },
  { id: 'query', group: 'Join and integrate', file: 'query.html', title: 'Dotaz / Query', lead: 'Ptej se dat v SQL přímo v prohlížeči: každý druh entity je tabulka, odpovídá SQLite přeložený do WebAssembly. / Ask the data in SQL, in your browser: every kind of entity is a table, answered by SQLite compiled to WebAssembly.' },
  { id: 'agents', group: 'Join and integrate', file: 'agents.html', title: 'Pro AI agenty / For AI agents', lead: 'WebMCP nástroje v každé stránce, llms.txt, JSON API s OpenAPI a stdio MCP server, vše generované z jednoho registru. / WebMCP tools in every page, llms.txt, the JSON API with OpenAPI and the stdio MCP server, all generated from one registry.' },
  { id: 'features', group: 'Read the docs', file: 'features.html', title: 'Funkce / Features', lead: 'Každá schopnost homenetu proti tomu, co potřebuje k existenci: otestovaná, zdokumentovaná, vynucená, viditelná, nasazená, vysvětlená, interaktivní a dostupná programům. / Every capability of homenet against what it needs to exist: tested, documented, enforced, visible, deployed, explained, interactive and served to programs.' },
  { id: 'docs', group: 'Read the docs', file: 'docs.html', title: 'Dokumentace / Docs', lead: 'Dokumentace, kterou veřejný repozitář publikuje, vyrenderovaná: publikační kontrakt, konvence webu a průvodce každou složkou. / The documentation the public repository publishes, rendered: the publishing contract, the site\'s conventions and every folder guide.' },
];

// The sidebar's groups, derived from PAGES in their order: each group with its pages' ids.
export const GROUPS = [...new Set(PAGES.map((p) => p.group))]
  .map((title) => ({ title, pages: PAGES.filter((p) => p.group === title).map((p) => p.id) }));

export const pageById = (id) => PAGES.find((p) => p.id === id);

export { plural };
// A role as a reader says it, counted: "4 servers", "1 ISP gateway", "1 switch with Wi-Fi".
const ROLE_NOUN = { gateway: ['ISP gateway'], nas: ['NAS', 'NASes'], 'switch-ap': ['switch with Wi-Fi', 'switches with Wi-Fi'] };
export const roleText = (role, n) => plural(n, ...(ROLE_NOUN[role] || [role]));
// The same role named once, without a count: "ISP gateway", "switch with Wi-Fi", "server".
export const roleNoun = (role) => (ROLE_NOUN[role] || [role])[0];
export const roles = (data) => countBy(data.hosts, 'role').map((r) => roleText(r.key, r.value)).join(', ');

// The route table: every exported file, in sitemap order (story pages, catalogues, entities).
// `slug` is the Next.js route segment ('' for the index), `file` the exported X.html. The rendered
// documents of the public tree are entities of the kind `doc` (src/lib/routes.mjs).
export function routeTable(index) {
  const slug = (file) => (file === 'index.html' ? '' : file.replace(/\.html$/, ''));
  return [
    ...PAGES.map((p) => ({ type: 'page', id: p.id, file: p.file, slug: slug(p.file) })),
    ...KINDS.map((k) => ({ type: 'catalogue', kind: k.kind, file: k.index, slug: slug(k.index) })),
    ...[...index.values()].map((e) => ({ type: 'entity', key: `${e.kind}:${e.id}`, kind: e.kind, file: e.file, slug: slug(e.file) })),
  ];
}

// What the sidebar marks as current for an address: the story page, the catalogue kind and the
// machine. `nav` carries the story pages, the kinds and the machines with their files.
export function activeOf(pathname, nav) {
  const file = (pathname.split('/').pop() || 'index').replace(/\.html$/, '').concat('.html');
  const page = nav.pages.find((p) => p.file === file);
  if (page) return { page: page.id, kind: null, host: null, catalogue: false };
  const cat = nav.kinds.find((k) => k.index === file);
  if (cat) return { page: null, kind: cat.kind, host: null, catalogue: true };
  const kind = nav.kinds.find((k) => file.startsWith(`${k.prefix || k.kind}-`));
  const host = nav.hosts.find((h) => h.file === file);
  return { page: null, kind: kind ? kind.kind : null, host: host ? host.id : null, catalogue: false };
}
