// ECharts options of the data-driven chart sections (hops, bars), pure functions of the
// section's props and the theme tokens, so the same option is built in the browser and checked
// in the unit tests. Every mark that has a page carries its href; the layer opens it on click.
import type { Theme } from '../viz/layer.client';

export interface Hop { name: string | null; rtt_ms: number | null; href: string | null }
export interface HopsProps { series: { name: string; hops: Hop[] }[] }
export interface BarsProps { items: { name: string; href: string; values: (number | null)[] }[]; series: string[]; unit: string }

// Round-trip time per hop: x is the hop, y the milliseconds; a hop with a page opens it.
export function hopsOption(props: HopsProps, t: Theme) {
  const longest = props.series.reduce<Hop[]>((a, sr) => (sr.hops.length > a.length ? sr.hops : a), []);
  return {
    tooltip: { trigger: 'axis' },
    legend: { show: props.series.length > 1, textStyle: { color: t.muted } },
    grid: { left: 48, right: 24, top: 36, bottom: 64 },
    xAxis: { type: 'category', data: longest.map((h) => h.name), axisLabel: { color: t.muted, rotate: longest.length > 6 ? 35 : 0 }, axisLine: { lineStyle: { color: t.grid } } },
    yAxis: { type: 'value', name: 'ms', nameTextStyle: { color: t.muted }, axisLabel: { color: t.muted }, splitLine: { lineStyle: { color: t.grid } } },
    series: props.series.map((sr) => ({ name: sr.name, type: 'line', connectNulls: true, symbolSize: 10, cursor: 'pointer', data: sr.hops.map((h) => ({ value: h.rtt_ms, href: h.href })) })),
  };
}

// Horizontal bars, one per item (each a link to its entity), one series per measure.
export function barsOption(props: BarsProps, t: Theme) {
  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v: number | null | undefined) => (v === null || v === undefined ? 'no answer' : `${v}${props.unit}`) },
    legend: { show: props.series.length > 1, textStyle: { color: t.muted } },
    grid: { left: 8, right: 48, top: 36, bottom: 8, containLabel: true },
    xAxis: { type: 'value', axisLabel: { color: t.muted }, splitLine: { lineStyle: { color: t.grid } } },
    yAxis: { type: 'category', inverse: true, data: props.items.map((it) => it.name), axisLabel: { color: t.ink }, axisLine: { lineStyle: { color: t.grid } } },
    series: props.series.map((name, i) => ({ name, type: 'bar', cursor: 'pointer', barMaxWidth: 18, label: { show: true, position: 'right', color: t.ink, formatter: (p: { value: number | null }) => (p.value === null ? '' : `${p.value}${props.unit}`) }, data: props.items.map((it) => ({ value: it.values[i], href: it.href })) })),
  };
}
