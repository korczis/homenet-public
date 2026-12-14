// Pure derivations over public/homenet.json and public/ecosystem.json.
// Runs unchanged in Node (build, README, tests) and in the browser (every page).
// Nothing here is hand-typed about the network: every count, name and edge comes from the data.

export const SCHEMA = 'homenet.public/v1';

// The validated 8-slot categorical palette (light and dark), shared by the site and the README.
export const PALETTE = {
  light: ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948'],
  dark: ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#008300', '#9085e9', '#e66767'],
};
export const ECOSYSTEM_SCHEMA = 'homenet.ecosystem/v1';

// Plain-language meaning of each link kind; the kinds themselves come from links[].
export const KIND_TEXT = {
  wire: 'gigabit cable',
  'slow-wire': '100 Mb cable',
  wifi: 'Wi-Fi',
  tailnet: 'Tailscale (WireGuard) tunnel',
};

export const ROLE_TEXT = {
  gateway: 'the ISP box that faces the internet',
  'switch-ap': 'switch and Wi-Fi access point',
  server: 'always-on Linux machine',
  nas: 'network storage',
  workstation: 'a computer someone sits at',
};

export function assertSchema(data) {
  if (!data || data.schema !== SCHEMA) {
    throw new Error(`expected schema ${SCHEMA}, got ${data && data.schema}`);
  }
  return data;
}

// [{key, value}] sorted by value desc, then key; empty keys become 'unknown'.
export function countBy(items, key) {
  const counts = new Map();
  for (const item of items) {
    const k = (typeof key === 'function' ? key(item) : item[key]) || 'unknown';
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  return [...counts].map(([k, value]) => ({ key: k, value }))
    .sort((a, b) => b.value - a.value || a.key.localeCompare(b.key));
}

export function linkKinds(data) {
  return countBy(data.links, 'kind').map(({ key, value }) => ({
    kind: key,
    links: value,
    cost: data.links.find((l) => l.kind === key).cost,
    text: KIND_TEXT[key] || key,
  }));
}

export function hostNames(data) {
  return new Set(data.hosts.map((h) => h.name));
}

// Every node a link names: hosts plus the virtual 'internet' and 'tailnet' nodes.
export function nodes(data) {
  const hosts = new Map(data.hosts.map((h) => [h.name, h]));
  const names = new Set(data.hosts.map((h) => h.name));
  for (const l of data.links) { names.add(l.from); names.add(l.to); }
  return [...names].sort().map((name) => {
    const host = hosts.get(name);
    return host ? { ...host, virtual: false } : { name, role: 'virtual', virtual: true };
  });
}

export function degree(data) {
  const d = {};
  for (const l of data.links) {
    d[l.from] = (d[l.from] || 0) + 1;
    d[l.to] = (d[l.to] || 0) + 1;
  }
  return d;
}

export function summary(data) {
  const hosts = data.hosts;
  const consensus = data.consensus || [];
  return {
    hosts: hosts.length,
    links: data.links.length,
    nodes: nodes(data).length,
    kinds: linkKinds(data).length,
    roles: countBy(hosts, 'role').length,
    tailnet: hosts.filter((h) => h.tailnet).length,
    agents: hosts.filter((h) => h.agent).length,
    paging: hosts.filter((h) => h.pages).length,
    resolvers: data.dns.resolvers.length,
    views: data.dns.views.length,
    upstream: data.dns.upstream.length,
    adrs: data.adrs.length,
    accepted: data.adrs.filter((a) => a.status === 'accepted').length,
    rounds: consensus.length,
    resolutions: consensus.reduce((n, c) => n + c.resolutions, 0),
    voices: consensus.reduce((n, c) => n + c.voices.length, 0),
    probes: Object.values(data.monitoring.probes).reduce((n, v) => n + v, 0),
  };
}

// Undirected Dijkstra over links[] (each link both ways), optionally restricted to some kinds.
// Returns {path, cost, expansions, hops} or null when `to` is unreachable.
export function shortestPath(data, from, to, kinds) {
  const allowed = kinds ? new Set(kinds) : null;
  const adj = new Map();
  for (const l of data.links) {
    if (allowed && !allowed.has(l.kind)) continue;
    for (const [a, b] of [[l.from, l.to], [l.to, l.from]]) {
      if (!adj.has(a)) adj.set(a, []);
      adj.get(a).push({ to: b, cost: l.cost, kind: l.kind });
    }
  }
  const dist = new Map([[from, 0]]);
  const prev = new Map();
  const done = new Set();
  let expansions = 0;
  for (;;) {
    let cur = null;
    for (const [n, d] of dist) {
      if (!done.has(n) && (cur === null || d < dist.get(cur) || (d === dist.get(cur) && n < cur))) {
        cur = n;
      }
    }
    if (cur === null) return null;
    done.add(cur);
    expansions += 1;
    if (cur === to) break;
    for (const e of adj.get(cur) || []) {
      const nd = dist.get(cur) + e.cost;
      if (!dist.has(e.to) || nd < dist.get(e.to)) {
        dist.set(e.to, nd);
        prev.set(e.to, { node: cur, kind: e.kind, cost: e.cost });
      }
    }
  }
  const path = [to];
  const hops = [];
  while (path[0] !== from) {
    const p = prev.get(path[0]);
    hops.unshift({ from: p.node, to: path[0], kind: p.kind, cost: p.cost });
    path.unshift(p.node);
  }
  return { path, cost: dist.get(to), expansions, hops };
}

// Nodes whose removal disconnects `to` from `from` (single points of failure on that route).
export function chokepoints(data, from, to) {
  const base = shortestPath(data, from, to);
  if (!base) return [];
  return base.path.slice(1, -1).filter((n) => {
    const without = { ...data, links: data.links.filter((l) => l.from !== n && l.to !== n) };
    return shortestPath(without, from, to) === null;
  });
}

// Cytoscape elements; `kinds` keeps only those link kinds (null = all).
export function graphElements(data, kinds) {
  const allowed = kinds ? new Set(kinds) : null;
  const deg = degree(data);
  const ns = nodes(data).map((n) => ({
    data: {
      id: n.name, label: n.name, role: n.role, virtual: n.virtual,
      os: n.os || '', degree: deg[n.name] || 0,
    },
    classes: n.virtual ? 'virtual' : `role-${n.role}${n.tailnet ? ' on-tailnet' : ''}`,
  }));
  const es = data.links.filter((l) => !allowed || allowed.has(l.kind)).map((l) => ({
    data: { id: linkId(l), source: l.from, target: l.to, kind: l.kind, cost: l.cost },
    classes: `kind-${l.kind}`,
  }));
  return [...ns, ...es];
}

export function neighbours(data, name) {
  return data.links.filter((l) => l.from === name || l.to === name)
    .map((l) => ({ name: l.from === name ? l.to : l.from, kind: l.kind, cost: l.cost }))
    .sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
}

// Split-horizon DNS: which view and resolver answer a client, and what the answer points to.
// `down` lists resolvers that are not answering (the failover parameter of the DNS simulator).
export function dnsAnswer(data, { client, target, down = [] }) {
  const byName = new Map(data.hosts.map((h) => [h.name, h]));
  const c = byName.get(client);
  const t = byName.get(target);
  if (!c || !t) throw new Error(`unknown host ${c ? target : client}`);
  const view = c.attachment === 'tailnet' ? 'tailnet' : 'lan';
  const resolver = data.dns.resolvers.find((r) => !down.includes(r)) || null;
  const fqdn = `${target}.${data.dns.zone}`;
  if (!resolver) {
    return { view, resolver: null, fqdn, answer: 'no answer: every resolver is down', via: null };
  }
  let answer;
  let via = null;
  if (view === 'lan') {
    answer = t.attachment === 'tailnet' ? 'its tailnet address' : 'its LAN address';
  } else if (t.tailnet) {
    answer = 'its tailnet address';
  } else {
    answer = 'its LAN address';
    via = data.dns.resolvers.find((r) => !down.includes(r) && byName.get(r).tailnet) || null;
  }
  return { view, resolver, fqdn, answer, via };
}

// Observability series, all derived from hosts[] and monitoring.
export function observability(data) {
  const hosts = data.hosts;
  const roles = countBy(hosts, 'role').map((r) => r.key);
  const byRole = (pred) => roles.map((role) => hosts.filter((h) => h.role === role && pred(h)).length);
  const os = countBy(hosts, 'os').map(({ key, value }) => ({
    name: key,
    value,
    children: countBy(hosts.filter((h) => (h.os || 'unknown') === key), 'arch')
      .map((a) => ({ name: a.key, value: a.value })),
  }));
  return {
    roles,
    hostsByRole: byRole(() => true),
    agentsByRole: byRole((h) => h.agent),
    pagingByRole: byRole((h) => h.pages),
    pageRoles: data.monitoring.page_roles,
    os,
    probes: Object.entries(data.monitoring.probes).map(([kind, value]) => ({ kind, value }))
      .sort((a, b) => b.value - a.value || a.kind.localeCompare(b.kind)),
    attachment: countBy(hosts, 'attachment'),
  };
}

export function groupHosts(data, by) {
  return countBy(data.hosts, by);
}

// Markdown for the decisions page; the page renders it with a Markdown renderer.
export function decisionsMarkdown(data) {
  const s = summary(data);
  const lines = [
    `## Architecture decisions (${s.adrs})`,
    '',
    '| ADR | Title | Status |',
    '| --- | --- | --- |',
    ...data.adrs.map((a) => `| ${a.id} | ${a.title} | ${a.status} |`),
    '',
  ];
  for (const c of data.consensus || []) {
    lines.push(`## Consensus round ${c.date}`, '',
      `**${c.resolutions}** numbered, binding resolutions from **${c.voices.length}** voices.`, '');
    for (const v of c.voices) lines.push(`- **${v.kind}**: ${v.verdicts}`);
    lines.push('');
  }
  return lines.join('\n');
}

// Verdict tally per consensus round: approve / changes / disagree / none.
export function verdictTally(round) {
  const buckets = { approve: 0, changes: 0, disagree: 0, none: 0, decision: 0 };
  for (const v of round.voices) {
    for (const verdict of v.verdicts.split(' / ')) {
      const t = verdict.toLowerCase();
      if (v.kind === 'decision') buckets.decision += 1;
      else if (t.startsWith('none')) buckets.none += 1;
      else if (t.startsWith('disagree')) buckets.disagree += 1;
      else if (t.includes('changes') || t.includes('conditions')) buckets.changes += 1;
      else buckets.approve += 1;
    }
  }
  return buckets;
}

// URL state: merge a view's keys into the current query, never rebuild it from scratch.
export function readState(search, defaults) {
  const q = new URLSearchParams(search);
  const out = {};
  for (const [key, def] of Object.entries(defaults)) {
    if (!q.has(key)) { out[key] = def; continue; }
    const raw = q.get(key);
    out[key] = Array.isArray(def) ? (raw === '' ? [] : raw.split(',')) : raw;
  }
  return out;
}

export function writeState(search, state, defaults) {
  const q = new URLSearchParams(search);
  for (const [key, value] of Object.entries(state)) {
    const def = defaults[key];
    const same = Array.isArray(value)
      ? Array.isArray(def) && value.join(',') === def.join(',')
      : value === def;
    if (same || value === null || value === undefined) q.delete(key);
    else q.set(key, Array.isArray(value) ? value.join(',') : String(value));
  }
  const s = q.toString();
  return s ? `?${s}` : '';
}

// Ecosystem: homenet at the centre, related public repositories around it.
export function ecosystemGraph(eco, center = 'homenet') {
  if (!eco || eco.schema !== ECOSYSTEM_SCHEMA) {
    throw new Error(`expected schema ${ECOSYSTEM_SCHEMA}`);
  }
  const repos = new Map(eco.repos.map((r) => [r.name, r]));
  const relations = eco.relations.filter((r) => repos.has(r.from) && repos.has(r.to));
  const deg = {};
  for (const r of relations) { deg[r.from] = (deg[r.from] || 0) + 1; deg[r.to] = (deg[r.to] || 0) + 1; }
  return {
    center,
    nodes: eco.repos.map((r) => ({ ...r, degree: deg[r.name] || 0, center: r.name === center })),
    edges: relations,
    kinds: countBy(relations, 'kind'),
    languages: countBy(eco.repos.filter((r) => r.language), 'language'),
  };
}

// A radial tree around the centre: radius by hop distance (relations taken both ways), and each
// node's angle inside its parent's wedge, wedges sized by leaf count. Nodes the centre cannot
// reach sit on one outer ring. Deterministic (names sorted), so the centre stays in the middle.
export function ringLayout(names, edges, center, radius = 160) {
  const adj = new Map(names.map((n) => [n, []]));
  for (const e of edges) {
    if (adj.has(e.from) && adj.has(e.to)) { adj.get(e.from).push(e.to); adj.get(e.to).push(e.from); }
  }
  const depth = new Map([[center, 0]]);
  const children = new Map(names.map((n) => [n, []]));
  const queue = [center];
  while (queue.length) {
    const cur = queue.shift();
    for (const n of [...adj.get(cur)].sort()) {
      if (!depth.has(n)) { depth.set(n, depth.get(cur) + 1); children.get(cur).push(n); queue.push(n); }
    }
  }
  const leaves = (n) => Math.max(1, children.get(n).reduce((sum, c) => sum + leaves(c), 0));
  const pos = { [center]: { x: 0, y: 0 } };
  const place = (n, from, to) => {
    let start = from;
    const total = leaves(n);
    for (const c of children.get(n)) {
      const span = ((to - from) * leaves(c)) / total;
      const a = start + span / 2 - Math.PI / 2;
      const r = radius * depth.get(c);
      pos[c] = { x: Math.round(r * Math.cos(a)), y: Math.round(r * Math.sin(a)) };
      place(c, start, start + span);
      start += span;
    }
  };
  place(center, 0, 2 * Math.PI);
  const far = Math.max(0, ...depth.values()) + 1;
  const rest = names.filter((n) => !depth.has(n)).sort();
  rest.forEach((n, i) => {
    const a = (2 * Math.PI * i) / rest.length - Math.PI / 2;
    pos[n] = { x: Math.round(radius * far * Math.cos(a)), y: Math.round(radius * far * Math.sin(a)) };
  });
  return pos;
}

// The monitoring pipeline as a graph. public/homenet.json may carry it as monitoring.pipeline
// ({nodes: [{id, label, group, host, text}], edges: [{from, to, label, kind}]}); otherwise it is
// derived from the design: the first resolver hosts the stack, the second watches it.
export function pipeline(data) {
  const given = data.monitoring.pipeline;
  if (given && Array.isArray(given.nodes) && Array.isArray(given.edges)) return given;
  const obs = data.observability || {};
  const [core, standby] = data.dns.resolvers;
  const watch = obs.watchdog || standby;
  const services = Object.fromEntries((obs.services || []).map((x) => [x.name, x.version]));
  const ver = (name) => (services[name] && services[name] !== 'local' ? ` Pinned at ${services[name]}.` : '');
  const agents = data.hosts.filter((h) => h.agent).map((h) => h.name);
  const probes = Object.entries(data.monitoring.probes).map(([k, v]) => `${v} ${k}`).join(', ');
  const n = (id, label, group, host, text) => ({ id, label, group, host, text });
  const nodes = [
    n('agents', 'Alloy agents', 'collect', agents.join(', '), `A small program on ${agents.length} machines (${agents.join(', ')}) that measures CPU, memory, disks and network and sends the numbers in.`),
    n('probes', 'blackbox probes', 'collect', core, `Checks from the outside, like a visitor would: ${probes}. A service that stops answering is noticed even if its machine looks fine.${ver('blackbox')}`),
    n('prometheus', 'Prometheus', 'store', core, `The time-series database that receives every number, keeps recent history and evaluates ${obs.alerts ? `the ${obs.alerts.length} alert rules` : 'the alert rules'} every few seconds.${ver('prometheus')}`),
    n('alertmanager', 'Alertmanager', 'alert', core, `Groups and de-duplicates firing alerts, so one outage sends one message, not fifty.${ver('alertmanager')}`),
    n('bridge', 'alert bridge', 'alert', core, 'Turns an alert into a short push message with minimal text: what is wrong and where, nothing private.'),
    n('ntfy', 'ntfy', 'notify', 'outside', 'A hosted push service outside the home network, so a message still gets out when the home is in trouble.'),
    n('phone', 'phone', 'notify', 'owner', 'Where a page lands. Only servers, storage and network gear may page; laptops never do.'),
    n('timescale', 'TimescaleDB', 'store', core, 'Long-term store: hourly rollups of the metrics, a daily continuous aggregate for reports, and the history of every alert.'),
    n('grafana', 'Grafana', 'view', core, `Dashboards that draw both the live numbers and the long-term history.${ver('grafana')}`),
    n('watchdog', 'watchdog', 'watch', watch, `An independent check on ${watch}. It pages by itself when ${core} or the alert pipeline goes silent, so silence never means "all good" by accident.`),
  ];
  if ('rollup' in services) {
    nodes.splice(nodes.findIndex((x) => x.id === 'timescale'), 0, n('rollup', 'rollup job', 'store', core, 'Every hour it reads the last hour from Prometheus and writes the rollup into TimescaleDB, so reports never depend on Prometheus keeping old data.'));
  }
  const e = (from, to, label, kind = 'data') => ({ from, to, label, kind });
  const edges = [
    e('agents', 'prometheus', 'remote write'),
    e('probes', 'prometheus', 'results'),
    e('prometheus', 'alertmanager', 'alert rules'),
    e('alertmanager', 'bridge', 'webhook'),
    e('bridge', 'ntfy', 'push'),
    e('ntfy', 'phone', 'notification'),
    ...('rollup' in services
      ? [e('prometheus', 'rollup', 'last hour'), e('rollup', 'timescale', 'hourly rollups')]
      : [e('prometheus', 'timescale', 'hourly rollups')]),
    e('alertmanager', 'timescale', 'alert history'),
    e('prometheus', 'grafana', 'live'),
    e('timescale', 'grafana', 'history'),
    e('watchdog', 'ntfy', 'pages directly'),
    e('watchdog', 'prometheus', 'watches', 'watch'),
    e('watchdog', 'alertmanager', 'watches', 'watch'),
    e('watchdog', 'bridge', 'watches', 'watch'),
  ];
  return { nodes, edges };
}

// What a failure silences and who still finds out. `failed` is a component id or a host name
// (every component on that host fails with it).
export function pipelineImpact(p, failed) {
  const down = new Set(p.nodes.filter((x) => x.id === failed || x.host === failed).map((x) => x.id));
  const data = p.edges.filter((e) => e.kind !== 'watch');
  const watched = p.edges.filter((e) => e.kind === 'watch');
  const watchers = new Set(watched.map((e) => e.from));
  const sources = p.nodes.filter((x) => !data.some((e) => e.to === x.id)).map((x) => x.id);
  const reachFrom = (from) => {
    const reach = new Set(from.filter((s) => !down.has(s)));
    for (let grew = true; grew;) {
      grew = false;
      for (const e of data) {
        if (reach.has(e.from) && !down.has(e.to) && !reach.has(e.to)) { reach.add(e.to); grew = true; }
      }
    }
    return reach;
  };
  const all = reachFrom(sources);
  const normal = reachFrom(sources.filter((s) => !watchers.has(s)));
  const silent = p.nodes.map((x) => x.id).filter((id) => !all.has(id));
  const sink = p.nodes.find((x) => !data.some((e) => e.from === x.id))?.id;
  const watchFires = watched.some((e) => !down.has(e.from) && silent.includes(e.to));
  let notifiedBy = 'nobody';
  if (!down.size) notifiedBy = 'nothing to report';
  else if (normal.has(sink)) notifiedBy = 'the alert pipeline';
  else if (watchFires && all.has(sink)) notifiedBy = 'the watchdog';
  return { down: [...down], silent, notifiedBy };
}

// Steps of the installer: `# step: ...` comments in the script, or the documented design.
export function installSteps(script, data) {
  const lines = (script || '').split('\n');
  const marked = lines.map((l) => /^\s*#\s*step\s*\d*\s*[:.)-]\s*(.+)$/i.exec(l)).filter(Boolean)
    .map((m) => m[1].trim());
  if (marked.length) return marked.map((title) => ({ title, who: /owner/i.test(title) ? 'owner' : 'script' }));
  // A script that announces its steps as `say "1/4 Title"` and ends with `say "done: next"`.
  const said = lines.map((l) => /\bsay\s+"(?:\d+\/\d+\s+(.+)|done:\s*(.+))"/.exec(l)).filter(Boolean)
    .map((m) => (m[1] ? { title: m[1].trim(), who: 'script' } : { title: m[2].trim(), who: 'owner' }));
  if (said.some((x) => x.who === 'script')) return said;
  const [core, standby] = data.dns.resolvers;
  return [
    { title: 'Join the tailnet: install Tailscale and run tailscale up', who: 'script' },
    { title: `Use MagicDNS; split DNS sends ${data.dns.zone} to ${core} and ${standby}`, who: 'script' },
    { title: 'Install Majordomus from majordomus.dev and join the mesh hub over the tailnet', who: 'script' },
    { title: 'The owner enrols the machine: an inventory entry, then just obs-agents and just verify', who: 'owner' },
  ];
}

// Longest-path layers over the data edges of a DAG, then positions: x by layer, y spread within
// the layer in node order. Watch edges do not shape the layers.
export function layered(p, { dx = 180, dy = 90 } = {}) {
  const data = p.edges.filter((e) => e.kind !== 'watch');
  const layer = Object.fromEntries(p.nodes.map((n) => [n.id, 0]));
  for (let i = 0; i < p.nodes.length; i += 1) {
    for (const e of data) layer[e.to] = Math.max(layer[e.to], layer[e.from] + 1);
  }
  const columns = {};
  for (const n of p.nodes) (columns[layer[n.id]] ||= []).push(n.id);
  // Barycenter ordering, left to right: a node sits at the mean rank of the nodes feeding it
  // (watch edges included, so the watchdog's targets line up with it), which keeps most
  // edges from crossing. Sources keep their declared order.
  const rank = {};
  for (const l of Object.keys(columns).map(Number).sort((a, b) => a - b)) {
    const ids = columns[l];
    // a node past the first layer is always fed by one already ranked
    const score = (id) => {
      const from = p.edges.filter((e) => e.to === id && e.from in rank).map((e) => rank[e.from]);
      return from.reduce((a, b) => a + b, 0) / from.length;
    };
    if (l > 0) ids.sort((a, b) => score(a) - score(b) || ids.indexOf(a) - ids.indexOf(b));
    ids.forEach((id, i) => { rank[id] = i - (ids.length - 1) / 2; });
  }
  const watchers = new Set(p.edges.filter((e) => e.kind === 'watch').map((e) => e.from));
  const pos = {};
  for (const [l, all] of Object.entries(columns)) {
    const ids = all.filter((id) => !watchers.has(id));
    ids.forEach((id, i) => { pos[id] = { x: Number(l) * dx, y: Math.round((i - (ids.length - 1) / 2) * dy) }; });
  }
  const bottom = Math.max(0, ...Object.values(pos).map((q) => q.y));
  [...watchers].forEach((id, i) => { pos[id] = { x: layer[id] * dx, y: bottom + Math.round(dy * (1.5 + i)) }; });
  return pos;
}

export const SEVERITIES = ['page', 'warning', 'info'];

// Alert rules as a reader sees them: label placeholders become ‹machine›, ‹mountpoint›, ...
export function alertRules(data) {
  const rules = ((data.observability || {}).alerts || []).map((r) => ({
    ...r,
    text: r.summary.replace(/\{\{\s*\$labels\.(\w+)\s*\}\}/g, (_m, l) => `‹${l === 'public_name' ? 'machine' : l}›`),
  }));
  const severities = [...SEVERITIES, ...new Set(rules.map((r) => r.severity))]
    .filter((v, i, a) => a.indexOf(v) === i && rules.some((r) => r.severity === v));
  const groups = [...new Set(rules.map((r) => r.group))].sort();
  const matrix = severities.map((sev) => groups.map((g) => rules.filter((r) => r.group === g && r.severity === sev).length));
  return { rules, severities, groups, matrix };
}

// A count with its noun: "1 machine", "3 links", plural(2, 'box', 'boxes') -> "2 boxes".
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// The id of a link (from--to): its page, its graph edge, its what-if key.
export const linkId = (l) => `${l.from}--${l.to}`;

// Whether an alert rule can fire for a machine: a rule templated over machines
// ({{ $labels.public_name }}, shown as ‹machine›) or one whose text names it.
export function watches(rule, name) {
  const word = new RegExp(`(^|[^\\w-])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^\\w-]|$)`);
  return rule.text.includes('‹machine›') || word.test(rule.text);
}

// The alert rules that can fire for a machine, as alertRules() gives them. The host page
// (routes.mjs) and the API's host detail (api.mjs) both read this one predicate.
export function alertsFor(data, name) {
  return alertRules(data).rules.filter((r) => watches(r, name));
}

// What the core measured about one machine (data.measured, written by the private side), or null.
export function measuredOf(data, name) {
  return ((data.measured && data.measured.hosts) || []).find((h) => h.name === name) || null;
}

export const ALGOGLYPH_URL = 'https://korczis.github.io/algoglyph/';

// The shortest paths the private side computed with algoglyph (schema homenet.paths/v1, public
// names only): which sources and targets exist, and the route between two of them.
export function algoglyphPaths(data) {
  const block = data.paths || { paths: [] };
  const routes = block.paths.map((r) => ({ ...r, cost: Number(r.cost) }));
  const uniq = (xs) => [...new Set(xs)].sort();
  return {
    version: block.algoglyph || null,
    routes,
    from: uniq(routes.map((r) => r.from)),
    to: uniq(routes.map((r) => r.to)),
    route: (from, to) => routes.find((r) => r.from === from && r.to === to) || null,
  };
}

// How homenet compares and what it does not claim (positioning in homenet.json, from the
// private docs/positioning.yaml and the consensus round it came from).
export function positioning(data) {
  const p = data.positioning || {};
  const market = p.market || [];
  const resolutions = p.resolutions || [];
  return {
    round: p.round ?? null,
    // The consensus folder (a round entity's date) the positioning and its resolutions came from.
    date: p.date ?? null,
    statement: p.statement || '',
    market,
    categories: countBy(market, 'category'),
    advantages: p.advantages || [],
    notClaims: p.not_claims || [],
    resolutions,
    statuses: countBy(resolutions, 'status'),
  };
}

// A small shell highlighter for the installer source: tokens of comments, strings, variables
// and keywords ({ cls, text }); everything else is plain text ({ cls: null, text }).
const SH_KEYWORDS = new Set(['if', 'then', 'else', 'elif', 'fi', 'for', 'in', 'do', 'done', 'case', 'esac', 'while', 'until', 'function', 'return', 'exit', 'set', 'local', 'export', 'readonly']);
const SH_TOKEN = /(#[^\n]*)|("(?:\\.|[^"\\])*"|'[^']*')|(\$\{[^}]*\}|\$[A-Za-z_][A-Za-z0-9_]*|\$[0-9@#?$!*-])|([A-Za-z_][A-Za-z0-9_-]*)|([\s\S])/g;

export function shellTokens(src) {
  const out = [];
  const push = (cls, text) => {
    const last = out[out.length - 1];
    if (!cls && last && !last.cls) last.text += text;
    else out.push({ cls, text });
  };
  for (const m of src.matchAll(SH_TOKEN)) {
    const [text, comment, string, variable, word] = m;
    if (comment && (m.index === 0 || /\s/.test(src[m.index - 1]))) push('sh-comment', text);
    else if (string) push('sh-string', text);
    else if (variable) push('sh-var', text);
    else if (word && SH_KEYWORDS.has(word)) push('sh-keyword', text);
    else push(null, text);
  }
  return out;
}
