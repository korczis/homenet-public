// The renderer-neutral graph: what a graph view draws, built from the public data and nothing
// else, so the library that draws it (components/viz/Graph.client.tsx picks one) can change in
// one place. A GraphSpec is plain data, serialisable from a server component to the browser:
//
//   nodes   { id, label, group, sub, href, size, badges, virtual, whole? }
//                                                         whole: the name a long label shortens
//   edges   { id, source, target, kind, cost, overlay,    overlay: drawn, never laid out
//             label, directed?, faint?, always? }        label: shown when the view marks
//                                                         the edge (always: shown always)
//   groups  { id, label, slot, icon }                      slot: index into the layer's palette
//   key     'groups' when the legend names the groups too
//   kinds   { id, label, slot, line }                      line: solid | dashed | dotted
//   layout  { kind: 'tree' | 'rings' | 'force' | 'preset' | 'star' | 'flow', root }    the default arrangement
//
// What a view marks (a lit route, a stopped machine, a faded neighbourhood) is not part of it
// either: the view passes marks to the graph component, by node and edge id.
// Positions are not part of it: src/lib/graph-layout.mjs adds them at build time.
import { KIND_TEXT, PALETTE, degree, hopRanks, nodes } from './model.mjs';
import { roleNoun } from './site.mjs';

// The look of a machine's role: its palette slot (the layer's validated palette) and its icon
// (components/ui/Icon.tsx). A role the table does not know is drawn as a server.
export const ROLE_LOOK = {
  server: { slot: 0, icon: 'network' },
  gateway: { slot: 1, icon: 'dns' },
  'switch-ap': { slot: 3, icon: 'switch' },
  switch: { slot: 3, icon: 'switch' },
  workstation: { slot: 4, icon: 'desktop' },
  nas: { slot: 6, icon: 'query' },
};
// The two nodes no inventory host stands for, as a reader names them.
export const VIRTUAL_LOOK = {
  internet: { sub: 'the world outside', icon: 'cloud' },
  tailnet: { sub: 'encrypted overlay', icon: 'lock' },
};
// How a link kind is drawn: its palette slot and its line. The tailnet is the overlay: it joins
// machines that already have a cable, so it is drawn but never shapes the layout.
export const KIND_LOOK = {
  wire: { slot: 0, line: 'solid' },
  'slow-wire': { slot: 0, line: 'dashed' },
  wifi: { slot: 1, line: 'dashed' },
  tailnet: { slot: 2, line: 'dotted' },
};
export const OVERLAY_KIND = 'tailnet';

const lookOf = (role) => ROLE_LOOK[role] || ROLE_LOOK.server;

// The links of the cheapest way from `root` to every node it reaches (Dijkstra by link cost, the
// first listed link on a tie), so a network with a backup link still lays out as a tree.
export function cheapestTree(links, root) {
  const best = new Map([[root, 0]]);
  const via = new Map();
  const open = new Set([root]);
  while (open.size) {
    const here = [...open].reduce((a, b) => (best.get(b) < best.get(a) ? b : a));
    open.delete(here);
    for (const l of links) {
      const there = l.from === here ? l.to : l.to === here ? l.from : null;
      const cost = best.get(here) + l.cost;
      if (there !== null && !(best.get(there) <= cost)) {
        best.set(there, cost); via.set(there, l); open.add(there);
      }
    }
  }
  return new Set(via.values());
}

// The network as a GraphSpec: every machine and virtual node, every link. `href(name)` is the
// address a node opens (the caller's one link function); `root` is where a tree starts.
export function graphSpec(data, { href, root = 'internet' }) {
  const deg = degree(data);
  const physical = new Set(data.links.filter((l) => l.kind !== OVERLAY_KIND).flatMap((l) => [l.from, l.to]));
  const ns = nodes(data).map((n) => {
    const group = n.virtual ? 'virtual' : n.role;
    const virtual = VIRTUAL_LOOK[n.name] || { sub: 'virtual node', icon: 'link' };
    return {
      id: n.name, label: n.name, group, href: href(n.name), size: deg[n.name] || 0, virtual: n.virtual,
      sub: n.virtual ? virtual.sub : roleNoun(n.role),
      icon: n.virtual ? virtual.icon : lookOf(n.role).icon,
      badges: n.tailnet ? ['tailnet'] : [],
    };
  });
  const tree = cheapestTree(data.links.filter((l) => l.kind !== OVERLAY_KIND), root);
  const es = data.links.map((l) => ({
    id: `${l.from}--${l.to}`, source: l.from, target: l.to, kind: l.kind, cost: l.cost, label: l.kind,
    // an overlay link of a machine that has a cable: its cable shapes the layout, not the tunnel;
    // and a second way in (a backup Wi-Fi, a second cable): the cheapest way in shapes it
    overlay: l.kind === OVERLAY_KIND
      ? [l.from, l.to].every((n) => physical.has(n) || n === OVERLAY_KIND)
      : tree.size > 0 && !tree.has(l),
  }));
  const used = [...new Set(ns.map((n) => n.group))];
  const groups = used.map((g) => (g === 'virtual'
    ? { id: g, label: 'virtual node', slot: null, icon: 'link' }
    : { id: g, label: roleNoun(g), ...lookOf(g) }));
  const kinds = [...new Set(es.map((e) => e.kind))].map((k) => ({
    id: k, label: KIND_TEXT[k] || k, ...(KIND_LOOK[k] || { slot: 0, line: 'solid' }),
  }));
  return { nodes: ns, edges: es, groups, kinds, layout: { kind: 'tree', root } };
}

// The same network as graphSpec(), but graded by hop: every node's group is its hop distance from
// the root (model.mjs hopRanks), so the colour and the legend read as tiers from the edge of the
// network inward — the "grades by hop" view — instead of by machine role. The layout stays the
// cheapest-tree from the root, and the link kinds keep their own look. A node the root cannot
// reach (none, normally) is drawn apart.
export function hopGraphSpec(data, { href, root = 'internet' }) {
  const rank = hopRanks(data, root);
  const base = graphSpec(data, { href, root });
  const far = Math.max(0, ...rank.values());
  const label = (r) => (r === 0 ? 'the edge (internet)' : r === far ? `${r} hops (deepest)` : `${r} hop${r === 1 ? '' : 's'}`);
  const ns = base.nodes.map((n) => {
    const r = rank.get(n.id);
    return { ...n, group: r === undefined ? 'unreached' : `hop-${r}`, sub: r === undefined ? n.sub : label(r) };
  });
  const tiers = [...new Set(rank.values())].sort((a, b) => a - b);
  const groups = tiers.map((r) => ({ id: `hop-${r}`, label: label(r), slot: r % PALETTE.light.length, icon: 'network' }));
  if (ns.some((n) => n.group === 'unreached')) groups.push({ id: 'unreached', label: 'not reached from the edge', slot: null, icon: 'link' });
  return { nodes: ns, edges: base.edges, groups, kinds: base.kinds, key: 'groups', layout: { kind: 'tree', root } };
}

// The look of a part of the monitoring pipeline, by its group.
export const PART_LOOK = {
  collect: { slot: 0, icon: 'measured' },
  store: { slot: 6, icon: 'query' },
  alert: { slot: 1, icon: 'observability' },
  notify: { slot: 2, icon: 'link' },
  view: { slot: 3, icon: 'compare' },
  watch: { slot: 4, icon: 'search' },
};
const PIPE_KINDS = {
  data: { label: 'data flow', slot: null, line: 'solid' },
  watch: { label: 'watches', slot: 4, line: 'dashed' },
};

// The monitoring pipeline (model.mjs pipeline()) as a GraphSpec: each part a card with the
// machine it runs on, each edge directed; a data edge always says what flows, a watch edge only
// when its part is chosen. `href(part)` is the page a part opens, if it has one.
export function pipelineSpec(p, { href }) {
  const lookOf = (g) => PART_LOOK[g] || PART_LOOK.collect;
  const ns = p.nodes.map((n) => ({
    id: n.id, label: n.label, group: n.group, sub: n.host, href: href(n), size: 0, virtual: false, icon: lookOf(n.group).icon, badges: [],
  }));
  const es = p.edges.map((e, i) => ({
    id: `p${i}`, source: e.from, target: e.to, kind: e.kind, cost: 1, overlay: false, label: e.label, directed: true, always: e.kind !== 'watch',
  }));
  const groups = [...new Set(ns.map((n) => n.group))].map((g) => ({ id: g, label: g, ...lookOf(g) }));
  const kinds = [...new Set(es.map((e) => e.kind))].map((k) => ({ id: k, ...(PIPE_KINDS[k] || PIPE_KINDS.data) }));
  return { nodes: ns, edges: es, groups, kinds, layout: { kind: 'preset' } };
}

// The palette slots of the kinds of relation between repositories, in the order of `kinds`.
const RELATION_SLOTS = [2, 1, 6, 3, 5];
export const MENTION = 'links to';

// The repositories around the centre (model.mjs ecosystemGraph()) as a GraphSpec: the centre, the
// supervised repositories and the rest, each relation a directed edge coloured by its kind (the
// order of `kinds`, so a kind keeps its colour when others are filtered out); a mere mention is
// faint and dashed.
export function ecoSpec({ nodes: repos, edges, kinds }) {
  const groupOf = (n) => (n.center ? 'center' : n.supervised ? 'supervised' : 'repo');
  const GROUP = {
    center: { label: 'this repository', slot: 7, icon: 'overview' },
    supervised: { label: 'supervised repository', slot: 0, icon: 'ecosystem' },
    repo: { label: 'related repository', slot: 4, icon: 'ecosystem' },
  };
  const ns = repos.map((n) => ({
    id: n.name, label: n.name, group: groupOf(n), sub: GROUP[groupOf(n)].label, href: n.file, size: n.degree, virtual: false, icon: GROUP[groupOf(n)].icon, badges: [],
  }));
  const es = edges.map((e) => ({
    id: `${e.from}->${e.to}:${e.kind}`, source: e.from, target: e.to, kind: e.kind, cost: 1, overlay: false, label: e.kind, directed: true, faint: e.kind === MENTION,
  }));
  const used = new Set(es.map((e) => e.kind));
  return {
    nodes: ns, edges: es,
    groups: [...new Set(ns.map((n) => n.group))].map((g) => ({ id: g, ...GROUP[g] })),
    kinds: kinds.map((k, i) => ({ id: k, label: k, slot: RELATION_SLOTS[i % RELATION_SLOTS.length], line: k === MENTION ? 'dashed' : 'solid' })).filter((k) => used.has(k.id)),
    layout: { kind: 'preset' },
  };
}

// A name in at most MOST letters, cut after a word; the tooltip and the text version say it whole.
const MOST = 36;
export function clipped(name) {
  if (name.length <= MOST) return name;
  return `${name.slice(0, MOST).replace(/[\s:,;-]+[^\s:,;-]*$/, '')}…`;
}

// The colours of the kinds of relation a page has, in the order they come; a link kind of the
// network keeps its own.
const KIND_SLOTS = [2, 1, 6, 3, 5, 4, 0];
const kindsOf = (edges, count) => [...new Set(edges.map((e) => e.kind))].map((k, i) => ({
  id: k, label: `${KIND_TEXT[k] || k}${count ? ` (${edges.filter((e) => e.kind === k).length})` : ''}`, ...(KIND_LOOK[k] || { slot: KIND_SLOTS[i % KIND_SLOTS.length], line: 'solid' }),
}));

// The neighbourhood of an entity (routes.mjs, the `ego` section) as a GraphSpec: the centre, or a
// link's two ends, and everything it relates to, each with the icon and the name of its kind.
// `look(kind)` is the kind's { label, icon }. Every link says how the two relate, unless there are
// more than CROWD: then the first of each kind does, and the legend counts them.
export const CROWD = 16;
export function egoSpec({ nodes: ns, edges }, { look }) {
  const kinds = [...new Set(ns.map((n) => n.kind))];
  const groups = kinds.map((k, i) => ({ id: k, label: look(k).label, icon: look(k).icon, slot: KIND_SLOTS.at(-1 - (i % KIND_SLOTS.length)) }));
  const by = Object.fromEntries(groups.map((g) => [g.id, g]));
  const crowd = edges.length > CROWD;
  return {
    nodes: ns.map((n) => ({ id: n.id, label: clipped(n.id), whole: n.id, group: n.kind, sub: by[n.kind].label, href: n.href, size: 0, virtual: false, icon: by[n.kind].icon, badges: [] })),
    edges: edges.map((e, i) => ({ id: `r${i}`, source: e.source, target: e.target, kind: e.kind, cost: e.cost, overlay: false, label: e.kind, always: !crowd || edges.findIndex((x) => x.kind === e.kind) === i })),
    groups, kinds: kindsOf(edges, crowd), key: 'groups', layout: { kind: 'star' },
  };
}

// The relations between the entities of one kind (routes.mjs, the `graph` section: rules, recipes,
// terms), or the links of the network between some machines, as a GraphSpec. An entity no relation
// touches is not drawn; its page's table has it. The colour says the group, so a name drops its `<group>.` prefix unless two names would then be one.
export function relationSpec({ nodes: all, edges }, { icon, noun }) {
  const size = new Map();
  for (const id of edges.flatMap((e) => [e.source, e.target])) size.set(id, (size.get(id) || 0) + 1);
  const ns = all.filter((n) => size.has(n.id));
  const short = (n) => (n.name.startsWith(`${n.group}.`) ? n.name.slice(n.group.length + 1) : n.name);
  const uses = ns.map(short);
  const label = (n) => clipped(uses.filter((x) => x === short(n)).length === 1 ? short(n) : n.name);
  const groups = [...new Set(ns.map((n) => n.group))].sort();
  return {
    nodes: ns.map((n) => ({ id: n.id, label: label(n), whole: n.name, group: n.group, sub: noun === n.group ? noun : `${noun}, ${n.group}`, href: n.href, size: size.get(n.id), virtual: false, icon, badges: [] })),
    edges: edges.map((e, i) => ({ id: `r${i}`, source: e.source, target: e.target, kind: e.kind, cost: 1, overlay: false, label: e.kind, directed: !KIND_LOOK[e.kind] })),
    groups: groups.map((g, i) => ({ id: g, label: g, slot: i % PALETTE.light.length, icon })),
    kinds: kindsOf(edges).map((k, i) => (KIND_LOOK[k.id] ? k : { ...k, slot: null, line: i ? 'dashed' : 'solid' })), key: 'groups', layout: { kind: 'flow' },
  };
}
