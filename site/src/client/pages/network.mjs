// Network: the topology as a Cytoscape graph, with the algoglyph shortest paths lit up on it.
// Parameters in the URL: kinds, layout, node, from, to.
import { graphElements, linkKinds, neighbours, nodes, KIND_TEXT, algoglyphPaths, ALGOGLYPH_URL } from '../../lib/model.mjs';
import { getState, setState, checkedValues, setChecked } from '../layer.mjs';
import { mountGraph, layoutFor, graphStyle } from '../graph.mjs';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function panelHtml(data, name) {
  const host = data.hosts.find((h) => h.name === name);
  const rows = neighbours(data, name).map((n) => `<li><a href="?node=${encodeURIComponent(n.name)}" data-node-link="${esc(n.name)}" class="text-primary-700 hover:underline dark:text-primary-500">${esc(n.name)}</a> over ${esc(KIND_TEXT[n.kind] || n.kind)} (cost ${n.cost})</li>`).join('');
  const facts = host
    ? `<p class="mb-2 text-sm text-gray-500 dark:text-gray-400">${esc(host.role)} · ${esc(host.os)}${host.arch ? ` · ${esc(host.arch)}` : ''} · attached by ${esc(host.attachment)}${host.tailnet ? ' · on the tailnet' : ''}${host.dns_resolver ? ' · DNS resolver' : ''}${host.agent ? ' · metrics agent' : ''}${host.pages ? ' · may page' : ''}</p>`
    : '<p class="mb-2 text-sm text-gray-500 dark:text-gray-400">A virtual node: not a machine, a network the machines meet in.</p>';
  const services = host && host.services && host.services.length
    ? `<p class="mb-2 text-sm text-gray-900 dark:text-white" data-panel-services>Services: ${host.services.map((x) => `<code>${esc(x)}</code>`).join(', ')}</p>`
    : '';
  return `<div class="p-4 bg-white rounded-lg shadow sm:p-6 dark:bg-gray-800"><h3 class="mb-2 text-xl font-bold text-gray-900 dark:text-white" data-panel-title>${esc(name)}</h3>${facts}${services}<ul class="space-y-1 text-sm text-gray-900 dark:text-white">${rows}</ul></div>`;
}

export function routeHtml(g, route, from, to, hidden) {
  if (!from) return '<div class="p-4 text-sm rounded-lg text-primary-800 bg-primary-50 dark:bg-gray-800 dark:text-primary-400" role="status" data-route-state="none">No path chosen.</div>';
  if (!route) return `<div class="p-4 text-sm rounded-lg text-yellow-800 bg-yellow-50 dark:bg-gray-800 dark:text-yellow-300" role="status" data-route-state="missing">algoglyph computed no path from ${esc(from)} to ${esc(to)}.</div>`;
  const note = hidden ? ` ${hidden} of its links are hidden by the kind filter.` : '';
  return `<div class="p-4 text-sm rounded-lg text-green-800 bg-green-50 dark:bg-gray-800 dark:text-green-400" role="status" data-route-state="shown" data-route-path="${esc(route.path.join(' '))}"><b>${route.path.map(esc).join(' → ')}</b>: cost ${route.cost}, ${route.hops} hop${route.hops === 1 ? '' : 's'}.${note} Computed by <a class="underline" href="${ALGOGLYPH_URL}">algoglyph</a>${g.version ? ` ${esc(g.version)}` : ''}.</div>`;
}

// The tree runs from the internet down through the wires and Wi-Fi. The tailnet is an overlay:
// its node, and the machines that reach home only through it, stand in a column to the right.
export function arrange(cy, layout, root) {
  if (layout !== 'breadthfirst') { cy.layout(layoutFor(layout, root)).run(); return; }
  const overlay = cy.edges('.kind-tailnet');
  const hub = cy.nodes('.virtual').filter((n) => n.id() !== root);
  const away = cy.nodes().not(hub).filter((n) => n.id() !== root && n.connectedEdges().not(overlay).empty());
  const tree = cy.elements().not(overlay).not(hub).not(away);
  tree.layout(layoutFor(layout, root)).run();
  const bb = tree.nodes().boundingBox();
  const mid = (bb.y1 + bb.y2) / 2;
  hub.forEach((n) => n.position({ x: bb.x2 + 160, y: mid }));
  away.forEach((n, i) => n.position({ x: bb.x2 + 300, y: mid + (i - (away.length - 1) / 2) * 90 }));
  cy.fit(undefined, 30);
}

export function init({ data }) {
  const all = linkKinds(data).map((k) => k.kind);
  const g = algoglyphPaths(data);
  const fromSel = document.getElementById('route-from');
  const toSel = document.getElementById('route-to');
  const result = document.getElementById('route-result');
  const defaults = { kinds: all, layout: 'breadthfirst', node: '', from: '', to: g.to[0] || '' };
  const state = getState(defaults);
  state.kinds = state.kinds.filter((k) => all.includes(k));
  setChecked('kind', state.kinds);
  const layoutSel = document.getElementById('layout');
  layoutSel.value = ['breadthfirst', 'concentric', 'cose'].includes(state.layout) ? state.layout : 'breadthfirst';
  const panel = document.getElementById('node-panel');
  const root = nodes(data).some((n) => n.name === 'internet') ? 'internet' : data.hosts.find((h) => h.role === 'gateway')?.name;
  let cy = null;

  function showRoute() {
    cy.elements().removeClass('route off-route');
    const route = fromSel.value ? g.route(fromSel.value, toSel.value) : null;
    let hidden = 0;
    if (route) {
      const on = cy.collection();
      route.path.forEach((id, i) => {
        on.merge(cy.getElementById(id));
        if (i === 0) return;
        const prev = route.path[i - 1];
        const edges = cy.edges().filter((e) => (e.source().id() === prev && e.target().id() === id)
          || (e.source().id() === id && e.target().id() === prev));
        if (edges.length) on.merge(edges); else hidden += 1;
      });
      on.addClass('route');
      cy.elements().not(on).addClass('off-route');
    }
    result.innerHTML = routeHtml(g, route, fromSel.value, toSel.value, hidden);
    setState({ from: fromSel.value, to: toSel.value }, defaults);
  }

  function select(name) {
    state.node = name || '';
    cy.elements().removeClass('faded labelled');
    cy.nodes().unselect();
    if (state.node && cy.getElementById(state.node).length) {
      const n = cy.getElementById(state.node);
      n.select();
      n.connectedEdges().addClass('labelled');
      cy.elements().not(n.closedNeighborhood()).addClass('faded');
      panel.innerHTML = panelHtml(data, state.node);
      panel.classList.remove('hidden');
    } else {
      state.node = '';
      panel.classList.add('hidden');
      panel.innerHTML = '';
    }
    setState({ node: state.node }, defaults);
  }

  function draw() {
    cy?.destroy();
    cy = mountGraph('topology', graphElements(data, state.kinds), { name: 'null' });
    arrange(cy, layoutSel.value, root);
    cy.on('tap', 'node', (e) => {
      if (fromSel?.value) { fromSel.value = ''; showRoute(); }
      select(e.target.id());
    });
    cy.on('tap', (e) => { if (e.target === cy) select(''); });
    select(state.node);
    if (fromSel) showRoute();
  }

  if (fromSel) {
    fromSel.value = g.from.includes(state.from) ? state.from : '';
    toSel.value = g.to.includes(state.to) ? state.to : defaults.to;
    for (const el of [fromSel, toSel]) {
      el.addEventListener('change', () => { select(''); showRoute(); });
    }
  }

  document.getElementById('kind-filter').addEventListener('change', () => {
    state.kinds = checkedValues('kind');
    setState({ kinds: state.kinds }, defaults);
    draw();
  });
  layoutSel.addEventListener('change', () => {
    setState({ layout: layoutSel.value }, defaults);
    draw();
  });
  panel.addEventListener('click', (e) => {
    const a = e.target.closest('[data-node-link]');
    if (!a) return;
    e.preventDefault();
    select(a.dataset.nodeLink);
  });
  draw();
  return { redraw() { cy.style(graphStyle()); } };
}
