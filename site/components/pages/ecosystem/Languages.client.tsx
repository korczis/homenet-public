'use client';
// The primary languages of the owner's public repositories, as the forges report them: one
// horizontal bar per language, drawn by ECharts through the layer. The static list carries every
// value.
import { useRef } from 'react';
import { Frame } from '../../viz/Frame.client';
import type { Theme } from '../../viz/layer.client';
import { useEChart } from '../../viz/use-echart.client';

export type Language = { language: string; repos: number };

function option(items: Language[], t: Theme) {
  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    grid: { left: 8, right: 40, top: 8, bottom: 8, containLabel: true },
    yAxis: { type: 'category', inverse: true, data: items.map((l) => l.language), axisLabel: { color: t.muted }, axisLine: { lineStyle: { color: t.grid } } },
    xAxis: { type: 'value', minInterval: 1, axisLabel: { color: t.muted }, splitLine: { lineStyle: { color: t.grid } } },
    series: [{ type: 'bar', name: 'repositories', data: items.map((l) => l.repos), barMaxWidth: 24, label: { show: true, position: 'right', color: t.ink } }],
  };
}

export function Languages({ items }: { items: Language[] }) {
  const box = useRef<HTMLDivElement>(null);
  useEChart(box, (t) => option(items, t), [items]);
  return (
    <Frame id="chart-languages" title="Primary languages of the public repositories" label="Bar chart of the primary languages of the owner's public repositories" height="h-80" boxRef={box}>
      <ul className="sr-only">{items.map((l) => <li key={l.language}>{l.language}: {l.repos}</li>)}</ul>
    </Frame>
  );
}
