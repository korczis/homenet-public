// The views of the API and the tools: one machine with everything known about it, the list of
// machines, a route, a DNS answer, the alert rules, the measured hops and the decisions. Pure
// functions of the public data; api.mjs writes them as files and registry.mjs serves them as
// tools (MCP, WebMCP).
import {
  alertRules, alertsFor, algoglyphPaths, countBy, degree, dnsAnswer, measuredOf, neighbours, nodes,
  shortestPath, verdictTally,
} from './model.mjs';

export function hostOf(data, name) {
  const host = data.hosts.find((h) => h.name === name);
  if (!host) throw new Error(`unknown host ${name}; known: ${data.hosts.map((h) => h.name).join(', ')}`);
  return host;
}

// The alert rules that can fire for a machine (alertsFor in model.mjs, the predicate the host
// page reads too), with the machine named in their text. A page-severity rule pages only when
// the machine may page (host.pages).
export function hostAlerts(data, name) {
  const host = hostOf(data, name);
  return alertsFor(data, name).map((r) => ({
    alert: r.alert,
    group: r.group,
    severity: r.severity,
    text: r.text.replaceAll('‹machine›', name),
    pages: r.severity === 'page' && host.pages,
  }));
}

// The traceroute hops to a machine (LAN and tailnet), or to the internet for 'internet'.
export function measuredHops(data, name) {
  const m = data.measured;
  if (!m) throw new Error('no measurements in this data (measured is absent)');
  const base = { name, vantage: m.vantage, measured_at: m.measured_at };
  if (name === 'internet') return { ...base, internet: m.internet.hops };
  const host = measuredOf(data, name);
  if (!host) throw new Error(`no measurement of ${name}`);
  return { ...base, up: host.up, lan: host.lan?.hops ?? null, tailnet: host.tailnet?.hops ?? null };
}

export function hostList(data) {
  const deg = degree(data);
  return {
    total: data.hosts.length,
    hosts: data.hosts.map((h) => ({
      ...h, degree: deg[h.name] || 0, url: `api/hosts/${h.name}.json`,
    })),
  };
}

export function hostDetail(data, name) {
  const host = hostOf(data, name);
  const routes = algoglyphPaths(data).routes;
  return {
    host,
    neighbours: neighbours(data, name),
    paths: {
      from: routes.filter((r) => r.from === name),
      to: routes.filter((r) => r.to === name),
    },
    alerts: hostAlerts(data, name),
    measured: measuredOf(data, name),
  };
}

export function route(data, from, to, kinds) {
  const known = new Set(nodes(data).map((n) => n.name));
  for (const n of [from, to]) if (!known.has(n)) throw new Error(`unknown node ${n}`);
  const r = shortestPath(data, from, to, kinds);
  if (!r) throw new Error(`no path from ${from} to ${to}${kinds ? ` over ${kinds.join(', ')}` : ''}`);
  return { from, to, ...r };
}

export function dns(data, client, target, down = []) {
  return { client, target, down, ...dnsAnswer(data, { client, target, down }) };
}

export function alertList(data, severity) {
  const a = alertRules(data);
  const alerts = severity ? a.rules.filter((r) => r.severity === severity) : a.rules;
  return {
    total: alerts.length,
    severities: a.severities,
    groups: a.groups,
    by_severity: countBy(a.rules, 'severity'),
    alerts,
  };
}

export function decisions(data) {
  return {
    adrs: data.adrs,
    accepted: data.adrs.filter((x) => x.status === 'accepted').length,
    consensus: (data.consensus || []).map((c) => ({ ...c, tally: verdictTally(c) })),
  };
}
