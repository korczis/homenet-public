// ECharts options of the Observability page's charts, pure functions of the props the server
// derives and the theme tokens, so the browser and the unit tests build the same option. Every
// mark with a page (a role) carries its href; a severity bar carries its severity, and a click
// on it filters the rules table.
import type { Theme } from '../../viz/layer.client';

export type Group = { key: string; value: number; href?: string };
export interface Coverage {
  roles: { key: string; href: string }[]; hostsByRole: number[]; agentsByRole: number[]; pagingByRole: number[];
  os: { name: string; value: number; children: { name: string; value: number }[] }[];
  probes: { kind: string; value: number }[];
}
export interface AlertMatrix { severities: string[]; groups: string[]; matrix: number[][] }

// The palette slot of a severity: red pages, yellow warns, blue informs; anything else pink.
const SEVERITY_SLOT: Record<string, number> = { page: 7, warning: 3, info: 0 };

const axis = (t: Theme) => ({ axisLine: { lineStyle: { color: t.grid } }, axisLabel: { color: t.muted }, splitLine: { lineStyle: { color: t.grid } } });
const tip = (t: Theme) => ({ trigger: 'axis', backgroundColor: t.surface, borderColor: t.grid, textStyle: { color: t.ink } });

export function hostsOption(groups: Group[], t: Theme) {
  return {
    tooltip: tip(t), grid: { left: 40, right: 16, top: 16, bottom: 40 },
    xAxis: { type: 'category', data: groups.map((g) => g.key), ...axis(t) },
    yAxis: { type: 'value', minInterval: 1, ...axis(t) },
    series: [{ type: 'bar', name: 'machines', cursor: 'pointer', data: groups.map((g) => ({ value: g.value, href: g.href })), barMaxWidth: 48, itemStyle: { borderRadius: [3, 3, 0, 0] }, label: { show: true, position: 'top', color: t.ink } }],
  };
}

export function osOption(c: Coverage, t: Theme) {
  return {
    tooltip: { trigger: 'item', backgroundColor: t.surface, borderColor: t.grid, textStyle: { color: t.ink } },
    series: [{
      type: 'sunburst', radius: ['15%', '92%'], nodeClick: false, emphasis: { focus: 'ancestor' },
      data: c.os, label: { color: t.ink, textBorderColor: t.surface, textBorderWidth: 2 },
      levels: [{}, { label: { rotate: 'tangential' } }, { label: { rotate: 'tangential', fontSize: 11 } }],
    }],
  };
}

export function coverageOption(c: Coverage, t: Theme) {
  const bars = (name: string, values: number[]) => ({ type: 'bar', name, cursor: 'pointer', data: values.map((value, i) => ({ value, href: c.roles[i].href })) });
  return {
    tooltip: tip(t), legend: { textStyle: { color: t.muted }, top: 0 },
    grid: { left: 40, right: 16, top: 36, bottom: 40 },
    xAxis: { type: 'category', data: c.roles.map((r) => r.key), ...axis(t) },
    yAxis: { type: 'value', minInterval: 1, ...axis(t) },
    series: [bars('machines', c.hostsByRole), bars('with an agent', c.agentsByRole), bars('may page', c.pagingByRole)],
  };
}

export function probesOption(c: Coverage, t: Theme) {
  return {
    tooltip: tip(t), grid: { left: 60, right: 30, top: 16, bottom: 30 },
    yAxis: { type: 'category', data: c.probes.map((p) => p.kind), ...axis(t) },
    xAxis: { type: 'value', minInterval: 1, ...axis(t) },
    series: [{ type: 'bar', name: 'probes', data: c.probes.map((p) => p.value), barMaxWidth: 32, label: { show: true, position: 'right', color: t.ink } }],
  };
}

// Stacked bars of rules per group and severity; the chosen severity stays opaque.
export function alertsOption(a: AlertMatrix, severity: string, t: Theme) {
  return {
    tooltip: tip(t), legend: { top: 0, textStyle: { color: t.ink } }, grid: { left: 40, right: 16, top: 36, bottom: 40 },
    xAxis: { type: 'category', data: a.groups, ...axis(t) },
    yAxis: { type: 'value', minInterval: 1, ...axis(t) },
    series: a.severities.map((sev, i) => ({
      type: 'bar', stack: 'rules', name: sev, barMaxWidth: 48, cursor: 'pointer',
      data: a.matrix[i].map((value) => ({ value, severity: sev })),
      itemStyle: { color: t.palette[SEVERITY_SLOT[sev] ?? 4], opacity: !severity || severity === sev ? 1 : 0.25 },
    })),
  };
}
