// Ecosystem: homenet at the centre of the owner's related public repositories (Cytoscape),
// and the language mix of every public repository (ECharts). Parameters: rel (relation kinds).
import { ecosystemGraph, ringLayout } from '../../lib/model.mjs';
import { ecInit, getState, setState, checkedValues, setChecked, axisStyle, theme, onResize } from '../layer.mjs';
import { mountGraph, graphStyle } from '../graph.mjs';

export function elements(g, kinds) {
  const allowed = new Set(kinds);
  const edges = g.edges.filter((e) => allowed.has(e.kind));
  const used = new Set([g.center, ...edges.flatMap((e) => [e.from, e.to])]);
  return [
    ...g.nodes.filter((n) => used.has(n.name)).map((n) => ({
      data: { id: n.name, label: n.name, degree: n.degree, url: n.url },
      classes: n.center ? 'center' : (n.supervised ? 'role-server' : 'role-workstation'),
    })),
    ...edges.map((e) => ({
      data: { id: `${e.from}->${e.to}:${e.kind}`, source: e.from, target: e.to, kind: e.kind },
      classes: 'directed',
    })),
  ];
}

export function languageOptions(eco) {
  const t = theme();
  const ax = axisStyle();
  const langs = eco.totals.languages;
  return {
    tooltip: { trigger: 'axis', backgroundColor: t.surface, borderColor: t.grid, textStyle: { color: t.ink } },
    grid: { left: 90, right: 30, top: 10, bottom: 30 },
    yAxis: { type: 'category', inverse: true, data: langs.map((l) => l.language), ...ax },
    xAxis: { type: 'value', minInterval: 1, ...ax },
    series: [{ type: 'bar', name: 'repositories', data: langs.map((l) => l.repos), barMaxWidth: 24, label: { show: true, position: 'right', color: t.ink } }],
  };
}

export function init({ eco }) {
  const g = ecosystemGraph(eco, eco.center);
  const all = g.kinds.map((k) => k.key);
  const defaults = { rel: all };
  const state = getState(defaults);
  setChecked('relation', state.rel.filter((k) => all.includes(k)));
  let cy = null;
  const chart = ecInit('chart-languages');

  function draw() {
    const kinds = checkedValues('relation');
    setState({ rel: kinds }, defaults);
    cy?.destroy();
    const els = elements(g, kinds);
    const pos = ringLayout(els.filter((e) => !e.data.source).map((e) => e.data.id),
      g.edges.filter((e) => kinds.includes(e.kind)), g.center);
    cy = mountGraph('eco-graph', els, { name: 'preset', positions: (n) => pos[n.id()], fit: true, padding: 40, animate: false });
    cy.on('tap', 'node', (e) => {
      const card = document.getElementById(`repo-${e.target.id().replace(/[^A-Za-z0-9-]/g, '-')}`);
      card.scrollIntoView({ block: 'center' });
      card.classList.add('ring-4', 'ring-primary-300');
      setTimeout(() => card.classList.remove('ring-4', 'ring-primary-300'), 1500);
    });
  }

  document.getElementById('relation-filter').addEventListener('change', draw);
  onResize('chart-languages', () => chart.resize());
  draw();
  const render = () => chart.setOption(languageOptions(eco), true);
  render();
  return { redraw() { cy.style(graphStyle()); render(); } };
}
