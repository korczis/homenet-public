// Network: the topology as a Cytoscape graph. Parameters in the URL: kinds, layout, node.
import { graphElements, linkKinds, neighbours, KIND_TEXT } from '../../lib/model.mjs';
import { getState, setState, checkedValues, setChecked } from '../layer.mjs';
import { mountGraph, layoutFor, graphStyle } from '../graph.mjs';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function panelHtml(data, name) {
  const host = data.hosts.find((h) => h.name === name);
  const rows = neighbours(data, name).map((n) => `<li><a href="?node=${encodeURIComponent(n.name)}" data-node-link="${esc(n.name)}" class="text-primary-700 hover:underline dark:text-primary-500">${esc(n.name)}</a> over ${esc(KIND_TEXT[n.kind] || n.kind)} (cost ${n.cost})</li>`).join('');
  const facts = host
    ? `<p class="mb-2 text-sm text-gray-500 dark:text-gray-400">${esc(host.role)} · ${esc(host.os)}${host.arch ? ` · ${esc(host.arch)}` : ''} · attached by ${esc(host.attachment)}${host.tailnet ? ' · on the tailnet' : ''}${host.dns_resolver ? ' · DNS resolver' : ''}${host.agent ? ' · metrics agent' : ''}${host.pages ? ' · may page' : ''}</p>`
    : '<p class="mb-2 text-sm text-gray-500 dark:text-gray-400">A virtual node: not a machine, a network the machines meet in.</p>';
  return `<div class="p-4 bg-white rounded-lg shadow sm:p-6 dark:bg-gray-800"><h3 class="mb-2 text-xl font-bold text-gray-900 dark:text-white" data-panel-title>${esc(name)}</h3>${facts}<ul class="space-y-1 text-sm text-gray-900 dark:text-white">${rows}</ul></div>`;
}

export function init({ data }) {
  const all = linkKinds(data).map((k) => k.kind);
  const defaults = { kinds: all, layout: 'breadthfirst', node: '' };
  const state = getState(defaults);
  state.kinds = state.kinds.filter((k) => all.includes(k));
  setChecked('kind', state.kinds);
  const layoutSel = document.getElementById('layout');
  layoutSel.value = ['breadthfirst', 'concentric', 'cose'].includes(state.layout) ? state.layout : 'breadthfirst';
  const panel = document.getElementById('node-panel');
  const root = data.hosts.find((h) => h.role === 'gateway')?.name || 'internet';
  let cy = null;

  function select(name) {
    state.node = name || '';
    cy.elements().removeClass('faded');
    cy.nodes().unselect();
    if (state.node && cy.getElementById(state.node).length) {
      const n = cy.getElementById(state.node);
      n.select();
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
    cy = mountGraph('topology', graphElements(data, state.kinds), layoutFor(layoutSel.value, root));
    cy.on('tap', 'node', (e) => select(e.target.id()));
    cy.on('tap', (e) => { if (e.target === cy) select(''); });
    select(state.node);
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
