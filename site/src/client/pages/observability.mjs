// Observability: ECharts views of hosts[] and monitoring, through the layer's one door.
// Parameter in the URL: by (the grouping of the first chart).
import { observability, groupHosts, pipeline, pipelineImpact, layered, alertRules } from '../../lib/model.mjs';
import { ecInit, getState, setState, axisStyle, theme, onResize } from '../layer.mjs';
import { mountGraph, graphStyle } from '../graph.mjs';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function impactHtml(p, failed) {
  if (!failed) return '<div class="p-4 text-sm rounded-lg text-primary-800 bg-primary-50 dark:bg-gray-800 dark:text-primary-400" role="status" data-impact="none">Nothing is broken: every number flows in, and an alert would reach the phone through the alert pipeline.</div>';
  const r = pipelineImpact(p, failed);
  const label = (id) => p.nodes.find((n) => n.id === id).label;
  const tone = r.notifiedBy === 'nobody' ? 'text-red-800 bg-red-50 dark:text-red-400' : 'text-yellow-800 bg-yellow-50 dark:text-yellow-300';
  return `<div class="p-4 text-sm rounded-lg ${tone} dark:bg-gray-800" role="status" data-impact="${esc(r.notifiedBy)}"><p class="mb-1">Broken: <b>${r.down.map((d) => esc(label(d))).join(', ')}</b>.</p><p class="mb-1">Goes silent: ${r.silent.map((d) => esc(label(d))).join(', ') || 'nothing else'}.</p><p>Who finds out: <b>${esc(r.notifiedBy)}</b>.</p></div>`;
}

function pipelineView(data) {
  const p = pipeline(data);
  const sel = document.getElementById('break');
  const valid = [...sel.options].map((o) => o.value);
  const defaults = { break: '', part: '' };
  const state = getState(defaults);
  sel.value = valid.includes(state.break) ? state.break : '';
  const panel = document.getElementById('pipeline-panel');
  const out = document.getElementById('pipeline-result');
  const pos = layered(p);
  const cy = mountGraph('pipeline', [
    ...p.nodes.map((n) => ({ data: { id: n.id, label: `${n.label}\n${n.host}`, degree: 4 }, classes: `group-${n.group}` })),
    ...p.edges.map((e, i) => ({ data: { id: `p${i}`, source: e.from, target: e.to, kind: e.label }, classes: `kind-${e.kind}${e.kind === 'watch' ? '' : ' always-labelled'}` })),
  ], { name: 'preset', positions: (n) => pos[n.id()], fit: true, padding: 30, animate: false });
  cy.style().selector('node').style({ 'text-wrap': 'wrap' }).update();

  function show(id) {
    const n = p.nodes.find((x) => x.id === id);
    cy.edges().removeClass('labelled');
    if (n) cy.getElementById(id).connectedEdges().addClass('labelled');
    if (!n) { panel.classList.add('hidden'); panel.innerHTML = ''; setState({ part: '' }, defaults); return; }
    panel.innerHTML = `<div class="p-4 bg-white rounded-lg shadow sm:p-6 dark:bg-gray-800"><h3 class="mb-2 text-xl font-bold text-gray-900 dark:text-white" data-part-title>${esc(n.label)}</h3><p class="mb-1 text-sm text-gray-500 dark:text-gray-400">runs on ${esc(n.host)}</p><p class="text-base text-gray-500 dark:text-gray-400">${esc(n.text)}</p></div>`;
    panel.classList.remove('hidden');
    setState({ part: id }, defaults);
  }

  function update() {
    setState({ break: sel.value }, defaults);
    out.innerHTML = impactHtml(p, sel.value);
    cy.elements().removeClass('silent broken');
    if (sel.value) {
      const r = pipelineImpact(p, sel.value);
      for (const id of r.silent) cy.getElementById(id).addClass('silent');
      for (const id of r.down) cy.getElementById(id).addClass('broken');
    }
  }

  cy.on('tap', 'node', (e) => show(e.target.id()));
  sel.addEventListener('change', update);
  update();
  show(state.part);
  return cy;
}

export const REGISTRY = [
  { id: 'chart-hosts', kind: 'bar', params: ['by'] },
  { id: 'chart-os', kind: 'sunburst', params: [], static: 'two levels only; hover shows each part' },
  { id: 'chart-coverage', kind: 'bar', params: [], static: 'one fixed comparison per role' },
  { id: 'chart-probes', kind: 'bar', params: [], static: 'counts per probe kind' },
  { id: 'chart-alerts', kind: 'bar', params: ['severity'], drill: 'a bar filters the rules table to its severity' },
];

const SEVERITY_COLOUR = { page: 7, warning: 3, info: 0 };

export function options(data, by, severity = '') {
  const o = observability(data);
  const a = alertRules(data);
  const pal = theme().palette;
  const groups = groupHosts(data, by);
  const t = theme();
  const ax = axisStyle();
  const tooltip = { trigger: 'axis', backgroundColor: t.surface, borderColor: t.grid, textStyle: { color: t.ink } };
  return {
    'chart-hosts': {
      tooltip, grid: { left: 40, right: 16, top: 16, bottom: 40 },
      xAxis: { type: 'category', data: groups.map((g) => g.key), ...ax },
      yAxis: { type: 'value', minInterval: 1, ...ax },
      series: [{ type: 'bar', name: 'machines', data: groups.map((g) => g.value), barMaxWidth: 48, itemStyle: { borderRadius: [3, 3, 0, 0] }, label: { show: true, position: 'top', color: t.ink } }],
    },
    'chart-os': {
      tooltip: { trigger: 'item', backgroundColor: t.surface, borderColor: t.grid, textStyle: { color: t.ink } },
      series: [{
        type: 'sunburst', radius: ['15%', '92%'], nodeClick: false, emphasis: { focus: 'ancestor' },
        data: o.os, label: { color: t.ink, textBorderColor: t.surface, textBorderWidth: 2 },
        levels: [{}, { label: { rotate: 'tangential' } }, { label: { rotate: 'tangential', fontSize: 11 } }],
      }],
    },
    'chart-coverage': {
      tooltip, legend: { textStyle: { color: t.muted }, top: 0 },
      grid: { left: 40, right: 16, top: 36, bottom: 40 },
      xAxis: { type: 'category', data: o.roles, ...ax },
      yAxis: { type: 'value', minInterval: 1, ...ax },
      series: [
        { type: 'bar', name: 'machines', data: o.hostsByRole },
        { type: 'bar', name: 'with an agent', data: o.agentsByRole },
        { type: 'bar', name: 'may page', data: o.pagingByRole },
      ],
    },
    'chart-alerts': {
      tooltip, legend: { top: 0, textStyle: { color: t.ink } }, grid: { left: 40, right: 16, top: 36, bottom: 40 },
      xAxis: { type: 'category', data: a.groups, ...ax },
      yAxis: { type: 'value', minInterval: 1, ...ax },
      series: a.severities.map((sev, i) => ({
        type: 'bar', stack: 'rules', name: sev, data: a.matrix[i], barMaxWidth: 48,
        itemStyle: { color: pal[SEVERITY_COLOUR[sev] ?? 4], opacity: !severity || severity === sev ? 1 : 0.25 },
      })),
    },
    'chart-probes': {
      tooltip, grid: { left: 60, right: 30, top: 16, bottom: 30 },
      yAxis: { type: 'category', data: o.probes.map((p) => p.kind), ...ax },
      xAxis: { type: 'value', minInterval: 1, ...ax },
      series: [{ type: 'bar', name: 'probes', data: o.probes.map((p) => p.value), barMaxWidth: 32, label: { show: true, position: 'right', color: t.ink } }],
    },
  };
}

export function init({ data }) {
  const defaults = { by: 'role', severity: '' };
  const sel = document.getElementById('group-by');
  const sev = document.getElementById('severity');
  const allowed = [...sel.options].map((o) => o.value);
  const severities = [...sev.options].map((o) => o.value);
  const state = getState(defaults);
  sel.value = allowed.includes(state.by) ? state.by : 'role';
  sev.value = severities.includes(state.severity) ? state.severity : '';
  const charts = {};

  function filterRules() {
    for (const row of document.querySelectorAll('#alerts-table tbody tr')) {
      row.hidden = Boolean(sev.value) && row.dataset.severity !== sev.value;
    }
  }

  function render() {
    filterRules();
    const opts = options(data, sel.value, sev.value);
    for (const { id } of REGISTRY) {
      charts[id] ||= ecInit(id);
      charts[id].setOption(opts[id], true);
    }
  }

  sel.addEventListener('change', () => {
    setState({ by: sel.value }, defaults);
    render();
  });
  sev.addEventListener('change', () => {
    setState({ severity: sev.value }, defaults);
    render();
  });
  for (const { id } of REGISTRY) onResize(id, () => charts[id].resize());
  render();
  charts['chart-alerts'].on('click', (e) => {
    sev.value = sev.value === e.seriesName ? '' : e.seriesName;
    sev.dispatchEvent(new Event('change'));
  });
  const cy = pipelineView(data);
  return { redraw() { render(); cy.style(graphStyle()); } };
}
