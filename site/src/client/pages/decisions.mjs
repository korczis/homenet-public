// Decisions: the Markdown (rendered at build time) re-rendered by marked in the browser from
// its source, and a stacked bar of verdicts per consensus round.
import { marked } from 'marked';
import { verdictTally } from '../../lib/model.mjs';
import { ecInit, axisStyle, theme, onResize } from '../layer.mjs';

export const BUCKETS = ['approve', 'changes', 'disagree', 'none', 'decision'];

export function options(data) {
  const rounds = data.consensus || [];
  const t = theme();
  const ax = axisStyle();
  return {
    tooltip: { trigger: 'axis', backgroundColor: t.surface, borderColor: t.grid, textStyle: { color: t.ink } },
    legend: { textStyle: { color: t.muted }, top: 0 },
    grid: { left: 40, right: 16, top: 40, bottom: 40 },
    xAxis: { type: 'category', data: rounds.map((r) => r.date), ...ax },
    yAxis: { type: 'value', minInterval: 1, ...ax },
    series: BUCKETS.map((b) => ({ type: 'bar', stack: 'v', name: b, data: rounds.map((r) => verdictTally(r)[b]) })),
  };
}

export function init({ data }) {
  const source = document.getElementById('decisions-source').textContent;
  document.getElementById('decisions-md').innerHTML = marked.parse(source);
  const chart = ecInit('chart-verdicts');
  const render = () => chart.setOption(options(data), true);
  onResize('chart-verdicts', () => chart.resize());
  render();
  return { redraw: render };
}
