// The renderer-neutral graph: what a graph view draws, built from the public data and nothing
// else, so the library that draws it (components/viz/Graph.client.tsx picks one) can change in
// one place. A GraphSpec is plain data, serialisable from a server component to the browser:
//
//   nodes   { id, label, group, sub, href, size, badges, virtual }
//   edges   { id, source, target, kind, cost, overlay }   overlay: drawn, never laid out
//   groups  { id, label, slot, icon }                      slot: index into the layer's palette
//   kinds   { id, label, slot, line }                      line: solid | dashed | dotted
//   layout  { kind: 'tree' | 'rings' | 'preset', root }    the default arrangement
//   highlight { path, selected }                           what a view marks
//
// Positions are not part of it: src/lib/graph-layout.mjs adds them at build time.
import { KIND_TEXT, degree, nodes } from './model.mjs';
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
  const es = data.links.map((l) => ({
    id: `${l.from}--${l.to}`, source: l.from, target: l.to, kind: l.kind, cost: l.cost,
    // an overlay link of a machine that has a cable: its cable shapes the layout, not the tunnel
    overlay: l.kind === OVERLAY_KIND && [l.from, l.to].every((n) => physical.has(n) || n === OVERLAY_KIND),
  }));
  const used = [...new Set(ns.map((n) => n.group))];
  const groups = used.map((g) => (g === 'virtual'
    ? { id: g, label: 'virtual node', slot: null, icon: 'link' }
    : { id: g, label: roleNoun(g), ...lookOf(g) }));
  const kinds = [...new Set(es.map((e) => e.kind))].map((k) => ({
    id: k, label: KIND_TEXT[k] || k, ...(KIND_LOOK[k] || { slot: 0, line: 'solid' }),
  }));
  return { nodes: ns, edges: es, groups, kinds, layout: { kind: 'tree', root }, highlight: {} };
}
