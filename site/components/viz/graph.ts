// Cytoscape style and layouts shared by every graph view (network, route finder, pipeline,
// ecosystem): pure functions of the theme tokens, so the browser and the unit tests build the
// same style. The palette slots follow the layer's validated palette; classes on the elements
// (role-*, kind-*, group-*, route, hit, faded, silent) select the look.
import type { Theme } from './layer.client';

type Node = { id: () => string; degree: (loops?: boolean) => number };

export function graphStyle(t: Theme) {
  const [blue, orange, green, yellow, pink, , violet, red] = t.palette;
  return [
    { selector: 'node', style: {
      label: 'data(label)', color: t.ink, 'font-size': 12, 'text-valign': 'bottom', 'text-margin-y': 6,
      'background-color': blue, width: 'mapData(degree, 0, 8, 22, 46)', height: 'mapData(degree, 0, 8, 22, 46)',
      'text-outline-color': t.surface, 'text-outline-width': 2,
    } },
    { selector: 'node.virtual', style: { shape: 'round-rectangle', 'background-color': t.muted } },
    { selector: 'node.role-gateway', style: { 'background-color': orange } },
    { selector: 'node.role-switch-ap', style: { 'background-color': yellow } },
    { selector: 'node.role-nas', style: { 'background-color': violet } },
    { selector: 'node.role-workstation', style: { 'background-color': pink } },
    { selector: 'node.center', style: { 'background-color': red, 'font-weight': 'bold' } },
    { selector: 'edge', style: { width: 2, 'line-color': t.grid, 'curve-style': 'bezier', 'font-size': 10, color: t.muted, 'text-rotation': 'autorotate', 'text-background-color': t.surface, 'text-background-opacity': 1, 'text-background-padding': 2 } },
    { selector: 'edge.labelled, edge.route, edge.hit, edge.always-labelled', style: { label: 'data(kind)' } },
    { selector: 'edge.kind-wire', style: { 'line-color': blue } },
    { selector: 'edge.kind-slow-wire', style: { 'line-color': blue, 'line-style': 'dashed' } },
    { selector: 'edge.kind-wifi', style: { 'line-color': orange, 'line-style': 'dashed' } },
    { selector: 'edge.kind-tailnet', style: { 'line-color': green, 'line-style': 'dotted', width: 1.5, opacity: 0.35, 'curve-style': 'haystack' } },
    { selector: 'node.on-tailnet', style: { 'border-width': 3, 'border-color': green } },
    { selector: 'edge.directed', style: { 'target-arrow-shape': 'triangle', 'target-arrow-color': t.muted } },
    { selector: 'node.group-collect', style: { 'background-color': blue } },
    { selector: 'node.group-store', style: { 'background-color': violet } },
    { selector: 'node.group-alert', style: { 'background-color': orange } },
    { selector: 'node.group-notify', style: { 'background-color': green } },
    { selector: 'node.group-view', style: { 'background-color': yellow } },
    { selector: 'node.group-watch', style: { 'background-color': pink } },
    { selector: 'edge.kind-data', style: { 'line-color': t.muted, 'target-arrow-shape': 'triangle', 'target-arrow-color': t.muted } },
    { selector: 'edge.kind-watch', style: { 'line-color': pink, 'line-style': 'dashed', 'target-arrow-shape': 'triangle', 'target-arrow-color': pink } },
    { selector: '.silent', style: { opacity: 0.25 } },
    { selector: 'node.broken', style: { 'border-width': 5, 'border-color': red, opacity: 1 } },
    { selector: '.faded', style: { opacity: 0.18 } },
    { selector: '.off-route', style: { opacity: 0.18 } },
    { selector: 'node.route', style: { 'border-width': 5, 'border-color': red } },
    { selector: 'edge.route', style: { 'line-color': red, width: 6, 'z-index': 10 } },
    { selector: 'edge.hit', style: { 'line-color': red, 'target-arrow-color': red, width: 5, 'z-index': 9 } },
    { selector: 'node.hit', style: { 'border-width': 4, 'border-color': red } },
    { selector: 'node:selected', style: { 'border-width': 5, 'border-color': t.ink } },
    // What-if (Network page): a stopped node, a cut link, a machine that lost the internet or DNS;
    // the same halo marks a single point of failure of a route (Tooling page).
    { selector: 'node.stopped', style: { 'background-color': t.muted, 'border-width': 4, 'border-color': red, 'border-style': 'dashed', opacity: 0.55 } },
    { selector: 'edge.cut', style: { 'line-color': red, 'line-style': 'dashed', opacity: 0.45, width: 2 } },
    { selector: 'node.lost, node.choke', style: { 'underlay-color': yellow, 'underlay-padding': 10, 'underlay-opacity': 0.55, 'underlay-shape': 'ellipse' } },
  ];
}

// A named layout: breadthfirst (a tree from the root), concentric (rings around the root) or
// cose (physics). Never animated: the layer's motion rule covers charts; graphs settle at once.
export function layoutFor(name: string, root?: string) {
  // Labels count as part of a node's size, so no layout puts a label over a neighbour.
  const common = { animate: false, fit: true, padding: 30, nodeDimensionsIncludeLabels: true };
  if (name === 'concentric') {
    return { name, ...common, concentric: (n: Node) => (n.id() === root ? 100 : n.degree()), levelWidth: () => 2, minNodeSpacing: 30 };
  }
  if (name === 'cose') return { name, ...common, randomize: false, nodeRepulsion: () => 9000, idealEdgeLength: () => 90 };
  return { name: 'breadthfirst', ...common, roots: root ? [root] : undefined, spacingFactor: 1.1, avoidOverlap: true };
}
