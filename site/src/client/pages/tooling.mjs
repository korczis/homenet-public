// Tooling: the route finder runs the same Dijkstra algoglyph runs, over links[].
// Parameters in the URL: from, to, via (allowed link kinds).
import { graphElements, shortestPath, chokepoints, linkKinds } from '../../lib/model.mjs';
import { getState, setState, checkedValues, setChecked } from '../layer.mjs';
import { mountGraph, layoutFor, graphStyle } from '../graph.mjs';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function resultHtml(data, from, to, kinds) {
  const best = shortestPath(data, from, to, kinds);
  if (!best) {
    return `<div class="p-4 text-sm rounded-lg text-red-800 bg-red-50 dark:bg-gray-800 dark:text-red-400" role="status" data-route="none">No route from <b>${esc(from)}</b> to <b>${esc(to)}</b> over ${kinds.length ? kinds.map(esc).join(', ') : 'no link kinds'}.</div>`;
  }
  const choke = kinds.length === linkKinds(data).length ? chokepoints(data, from, to) : [];
  const tone = choke.length ? 'text-yellow-800 bg-yellow-50 dark:text-yellow-300' : 'text-primary-800 bg-primary-50 dark:text-primary-400';
  const steps = best.hops.map((h) => `<li>${esc(h.from)} → ${esc(h.to)} <span class="text-gray-500 dark:text-gray-400">(${esc(h.kind)}, ${h.cost})</span></li>`).join('');
  return `<div class="p-4 text-sm rounded-lg ${tone} dark:bg-gray-800" role="status" data-route="${esc(best.path.join('>'))}" data-cost="${best.cost}"><p class="mb-2">From <b>${esc(from)}</b> to <b>${esc(to)}</b>: <b>${esc(best.path.join(' → '))}</b>, cost ${best.cost}, ${best.expansions} expansions.</p><ol class="ml-5 list-decimal">${steps}</ol>${choke.length ? `<p class="mt-2" data-choke="${esc(choke.join(','))}">Single points of failure on the way: <b>${choke.map(esc).join(', ')}</b>. Lose one and there is no route at all.</p>` : ''}</div>`;
}

export function init({ data }) {
  const all = linkKinds(data).map((k) => k.kind);
  const fromSel = document.getElementById('route-from');
  const toSel = document.getElementById('route-to');
  const names = [...fromSel.options].map((o) => o.value);
  const defaults = { from: fromSel.value, to: toSel.value, via: all };
  const state = getState(defaults);
  fromSel.value = names.includes(state.from) ? state.from : defaults.from;
  toSel.value = names.includes(state.to) ? state.to : defaults.to;
  setChecked('route-kind', state.via.filter((k) => all.includes(k)));
  const out = document.getElementById('route-result');
  const cy = mountGraph('route', graphElements(data, null), layoutFor('breadthfirst', 'internet'));

  function update() {
    const kinds = checkedValues('route-kind');
    setState({ from: fromSel.value, to: toSel.value, via: kinds }, defaults);
    out.innerHTML = resultHtml(data, fromSel.value, toSel.value, kinds);
    cy.elements().removeClass('hit faded');
    cy.edges().filter((e) => !kinds.includes(e.data('kind'))).addClass('faded');
    const best = shortestPath(data, fromSel.value, toSel.value, kinds);
    if (best) {
      for (const n of best.path) cy.getElementById(n).addClass('hit');
      for (const h of best.hops) cy.edges().filter((e) => (e.data('source') === h.from && e.data('target') === h.to) || (e.data('source') === h.to && e.data('target') === h.from)).addClass('hit');
    }
  }

  for (const el of [fromSel, toSel]) el.addEventListener('change', update);
  for (const el of document.querySelectorAll('input[name="route-kind"]')) el.addEventListener('change', update);
  update();
  return { redraw() { cy.style(graphStyle()); } };
}
