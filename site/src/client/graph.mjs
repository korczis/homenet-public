// Cytoscape helpers shared by the network, route and ecosystem views.
import cytoscape from 'cytoscape';
import { theme, onResize } from './layer.mjs';

export function graphStyle() {
  const t = theme();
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
    { selector: '.hit', style: { 'line-color': red, 'target-arrow-color': red, width: 5, 'z-index': 9 } },
    { selector: 'node.hit', style: { 'border-width': 4, 'border-color': red } },
    { selector: 'node:selected', style: { 'border-width': 5, 'border-color': t.ink } },
  ];
}

export function layoutFor(name, root) {
  const common = { animate: false, fit: true, padding: 30 };
  if (name === 'concentric') {
    return { name, ...common, concentric: (n) => (n.id() === root ? 100 : n.degree()), levelWidth: () => 2, minNodeSpacing: 30 };
  }
  if (name === 'cose') return { name, ...common, randomize: false, nodeRepulsion: () => 9000, idealEdgeLength: () => 90 };
  return { name: 'breadthfirst', ...common, roots: root ? [root] : undefined, spacingFactor: 1.1 };
}

// One Cytoscape instance per box; resized when its frame is maximized or restored.
export function mountGraph(id, elements, layout) {
  const cy = cytoscape({
    container: document.getElementById(id),
    elements,
    style: graphStyle(),
    layout,
    wheelSensitivity: 0.2,
    userZoomingEnabled: false,
    boxSelectionEnabled: false,
  });
  // Ctrl + wheel zooms, a plain wheel scrolls the page.
  cy.container().addEventListener('wheel', (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    cy.zoom({ level: cy.zoom() * (e.deltaY < 0 ? 1.1 : 0.9), renderedPosition: { x: e.offsetX, y: e.offsetY } });
  }, { passive: false });
  onResize(id, () => { cy.resize(); cy.fit(undefined, 30); });
  window.__graphs = { ...(window.__graphs || {}), [id]: cy };
  return cy;
}
