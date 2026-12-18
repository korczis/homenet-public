// The what-if model of the Network page and the landing page's network demo: cut links and stop
// machines, then ask every machine that is still running how it reaches the internet and a DNS
// resolver. Pure, so the server renders the single points of failure and the browser recomputes
// a reader's scenario from the same functions. The paths are the Dijkstra of src/lib/model.mjs over the link costs.
import { pageHref } from '../../src/lib/links.mjs';
import { linkId as idOf, shortestPath } from '../../src/lib/model.mjs';

export type Link = { from: string; to: string; kind: string; cost: number };
export type Host = { name: string; role: string };
export type Net = { hosts: Host[]; links: Link[]; resolvers: string[] };
export type Route = { path: string[]; cost: number };
export type Removed = { cut: string[]; stop: string[] };
export type Reach = { name: string; internet: Route | null; dns: Route | null };
export type Row = {
  name: string; stopped: boolean; before: Reach; after: Reach;
  lostInternet: boolean; lostDns: boolean; rerouted: boolean;
};
export type Impact = { rows: Row[]; lostInternet: string[]; lostDns: string[]; rerouted: string[] };

export const NONE: Removed = { cut: [], stop: [] };

// The id of a link, as the GraphSpec (src/lib/graph-spec.mjs) names its edge.
export const linkId: (l: Link) => string = idOf;

// The node that stands for the internet: the virtual `internet`, else the gateway, else none.
export function exitOf(net: Net): string | null {
  if (net.links.some((l) => l.from === 'internet' || l.to === 'internet')) return 'internet';
  return net.hosts.find((h) => h.role === 'gateway')?.name ?? null;
}

const route = (r: { path: string[]; cost?: number } | null): Route | null => (r ? { path: r.path, cost: r.cost! } : null);
const same = (a: Route | null, b: Route | null) => a?.path.join(' ') === b?.path.join(' ');

// The links left once some are cut and some nodes are stopped.
export const remaining = (links: Link[], { cut, stop }: Removed) => links.filter((l) => !cut.includes(linkId(l)) && !stop.includes(l.from) && !stop.includes(l.to));

// How every running machine reaches the internet and its nearest running resolver.
export function reach(net: Net, removed: Removed): Reach[] {
  const { stop } = removed;
  const links = remaining(net.links, removed);
  const exit = exitOf(net);
  const resolvers = net.resolvers.filter((r) => !stop.includes(r));
  return net.hosts.filter((h) => !stop.includes(h.name)).map((h) => {
    const dns = resolvers.map((r) => route(shortestPath({ links }, h.name, r)))
      .filter((r): r is Route => r !== null)
      .sort((a, b) => a.cost - b.cost)[0] ?? null;
    const internet = exit && !stop.includes(exit) ? route(shortestPath({ links }, h.name, exit)) : null;
    return { name: h.name, internet, dns };
  });
}

// What a scenario changes: per machine before and after, and who loses what.
export function impact(net: Net, removed: Removed): Impact {
  const before = new Map(reach(net, NONE).map((r) => [r.name, r]));
  const after = new Map(reach(net, removed).map((r) => [r.name, r]));
  const rows = net.hosts.map((h) => {
    const b = before.get(h.name)!;
    const a = after.get(h.name) ?? { name: h.name, internet: null, dns: null };
    const stopped = !after.has(h.name);
    return {
      name: h.name, stopped, before: b, after: a,
      lostInternet: !stopped && Boolean(b.internet) && !a.internet,
      lostDns: !stopped && Boolean(b.dns) && !a.dns,
      rerouted: !stopped && Boolean(a.internet || a.dns) && (!same(a.internet, b.internet) || !same(a.dns, b.dns)),
    };
  });
  const names = (f: (r: Row) => boolean) => rows.filter(f).map((r) => r.name);
  return { rows, lostInternet: names((r) => r.lostInternet), lostDns: names((r) => r.lostDns), rerouted: names((r) => r.rerouted) };
}

// Every single loss that cuts a running machine off the internet or DNS: each node stopped
// alone, then each link cut alone. The reader can open each one as a scenario.
export function singlePoints(net: Net) {
  const names = [...new Set(net.links.flatMap((l) => [l.from, l.to]))].sort();
  const nodes = names.map((n) => ({ id: n, removed: { cut: [], stop: [n] }, impact: impact(net, { cut: [], stop: [n] }) }));
  const links = net.links.map((l) => ({ id: linkId(l), removed: { cut: [linkId(l)], stop: [] }, impact: impact(net, { cut: [linkId(l)], stop: [] }) }));
  return [...nodes, ...links].filter((x) => x.impact.lostInternet.length || x.impact.lostDns.length);
}

// The address of a scenario on the Network page.
export const scenarioHref = (r: Removed) => pageHref('network', { stop: r.stop, cut: r.cut });
