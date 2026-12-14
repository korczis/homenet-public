// How it compares: the market tools by category (ECharts), filtered with the table. Parameter in
// the URL: category. A bar toggles its category; the select and the address do the same.
import { positioning } from '../../lib/model.mjs';
import { ecInit, getState, setState, axisStyle, theme, onResize } from '../layer.mjs';

export const REGISTRY = [
  { id: 'chart-market', kind: 'bar', params: ['category'], drill: 'a bar filters the market table to its category' },
];

export function options(data, category = '') {
  const c = positioning(data);
  const t = theme();
  const ax = axisStyle();
  const cats = [...c.categories].reverse();
  return {
    'chart-market': {
      grid: { left: 8, right: 32, top: 8, bottom: 8, containLabel: true },
      tooltip: { trigger: 'item', formatter: (p) => `${p.name}: ${c.market.filter((m) => m.category === p.name).map((m) => m.tool).join('; ')}` },
      xAxis: { type: 'value', minInterval: 1, ...ax },
      yAxis: { type: 'category', data: cats.map((k) => k.key), ...ax, axisLabel: { ...(ax.axisLabel || {}), width: 120, overflow: 'break' } },
      series: [{
        type: 'bar', name: 'tools', barMaxWidth: 28,
        data: cats.map((k) => ({ value: k.value, itemStyle: { color: t.palette[0], opacity: !category || category === k.key ? 1 : 0.25 } })),
        label: { show: true, position: 'right', color: t.ink },
      }],
    },
  };
}

export function init({ data }) {
  const defaults = { category: '' };
  const sel = document.getElementById('category');
  const valid = [...sel.options].map((o) => o.value);
  const state = getState(defaults);
  sel.value = valid.includes(state.category) ? state.category : '';
  const chart = ecInit('chart-market');

  function render() {
    for (const row of document.querySelectorAll('#market-table tbody tr')) {
      row.hidden = Boolean(sel.value) && row.dataset.category !== sel.value;
    }
    chart.setOption(options(data, sel.value)['chart-market'], true);
  }

  sel.addEventListener('change', () => {
    setState({ category: sel.value }, defaults);
    render();
  });
  chart.on('click', (e) => {
    sel.value = sel.value === e.name ? '' : e.name;
    sel.dispatchEvent(new Event('change'));
  });
  onResize('chart-market', () => chart.resize());
  render();
  return { redraw: render };
}
