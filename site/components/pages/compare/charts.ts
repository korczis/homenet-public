// The ECharts option of the market chart: tools per category as horizontal bars, the largest
// category on top; the chosen category stays opaque. A pure function of the props and the
// theme tokens, so the browser and the unit tests build the same option.
import type { Theme } from '../../viz/layer.client';

export type Category = { key: string; value: number; tools: string[] };

export function marketOption(categories: Category[], category: string, t: Theme) {
  const cats = [...categories].reverse();
  return {
    grid: { left: 8, right: 32, top: 8, bottom: 8, containLabel: true },
    tooltip: { trigger: 'item', formatter: (p: { name: string }) => `${p.name}: ${categories.find((c) => c.key === p.name)!.tools.join('; ')}` },
    xAxis: { type: 'value', minInterval: 1, axisLabel: { color: t.muted }, splitLine: { lineStyle: { color: t.grid } } },
    yAxis: { type: 'category', data: cats.map((k) => k.key), axisLine: { lineStyle: { color: t.grid } }, axisLabel: { color: t.muted, width: 120, overflow: 'break' } },
    series: [{
      type: 'bar', name: 'tools', barMaxWidth: 28, cursor: 'pointer',
      data: cats.map((k) => ({ value: k.value, category: k.key, itemStyle: { color: t.palette[0], opacity: !category || category === k.key ? 1 : 0.25 } })),
      label: { show: true, position: 'right', color: t.ink },
    }],
  };
}
