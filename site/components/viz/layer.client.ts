// The viz layer: the one door to ECharts (ecInit), the validated palette, theme tokens, motion
// that honours prefers-reduced-motion, and the theme watcher every chart and graph redraws on.
// Browser only. ECharts is registered here with exactly the charts and components the site uses;
// a page that needs another chart type adds it to the use([...]) list below, nowhere else.
import * as echarts from 'echarts/core';
import { BarChart, GraphChart, LineChart, PieChart, SunburstChart } from 'echarts/charts';
import {
  AriaComponent, GridComponent, LegendComponent, TooltipComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { PALETTE } from '../../src/lib/model.mjs';

echarts.use([BarChart, GraphChart, LineChart, PieChart, SunburstChart, AriaComponent, GridComponent,
  LegendComponent, TooltipComponent, CanvasRenderer]);

export { echarts, PALETTE };

export type Chart = echarts.ECharts;
export type EChartsOption = echarts.EChartsCoreOption;
export type Theme = ReturnType<typeof theme>;

declare global {
  interface Window { __charts?: Record<string, Chart>; __viz?: { ecInit: typeof ecInit } }
}

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isDark = () => document.documentElement.classList.contains('dark');

export function theme() {
  const dark = isDark();
  return {
    dark,
    palette: dark ? PALETTE.dark : PALETTE.light,
    ink: dark ? '#f9fafb' : '#111827',
    muted: dark ? '#9ca3af' : '#6b7280',
    grid: dark ? '#374151' : '#e5e7eb',
    surface: dark ? '#1f2937' : '#ffffff',
  };
}

// Calls `fn` whenever the theme (the `dark` class on <html>) changes; returns the unsubscribe.
export function onThemeChange(fn: () => void) {
  let dark = isDark();
  const watch = new MutationObserver(() => {
    if (isDark() === dark) return;
    dark = isDark();
    fn();
  });
  watch.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  return () => watch.disconnect();
}

// The only place that creates an ECharts instance. It refuses a hidden or missing box, adds
// the palette, ink, aria description (from the box's aria-label) and motion to every option,
// resizes with its box, and registers the chart under the box id (window.__charts).
export function ecInit(box: HTMLElement | null): Chart {
  if (!box || box.offsetWidth === 0) throw new Error(`chart box ${box ? box.id : ''} is hidden or missing`);
  echarts.getInstanceByDom(box)?.dispose();
  const chart = echarts.init(box, null, { renderer: 'canvas' });
  const set = chart.setOption.bind(chart);
  chart.setOption = ((option: echarts.EChartsCoreOption) => {
    const t = theme();
    const motion = reducedMotion()
      ? { animation: false }
      : { animationDuration: 850, animationEasing: 'cubicOut', animationDelay: (i: number) => Math.min(i * 14, 420), animationDurationUpdate: 380 };
    return set(<echarts.EChartsCoreOption>{
      color: t.palette,
      textStyle: { color: t.ink, fontFamily: 'Inter Variable, Inter, ui-sans-serif, system-ui, sans-serif' },
      aria: { enabled: true, label: { description: box.getAttribute('aria-label') } },
      ...motion,
      ...option,
    });
  }) as Chart['setOption'];
  const resize = new ResizeObserver(() => chart.resize());
  resize.observe(box);
  chart.on('finished', () => box.setAttribute('data-drawn', 'true'));
  const dispose = chart.dispose.bind(chart);
  chart.dispose = () => { resize.disconnect(); dispose(); };
  window.__charts = { ...window.__charts, [box.id]: chart };
  window.__viz = { ecInit };
  return chart;
}
