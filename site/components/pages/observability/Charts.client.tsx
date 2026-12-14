'use client';
// The four charts of what is watched: machines by a chosen grouping (parameter `by` in the URL),
// operating systems and architectures, agent and paging coverage per role, and the external
// probes. A bar of a role opens the role's page. Every value is in each frame's static list.
import { useEffect, useRef, useState } from 'react';
import { Select } from '../../viz/Controls';
import { Frame } from '../../viz/Frame.client';
import { getState, setState } from '../../viz/url-state.client';
import { useEChart } from '../../viz/use-echart.client';
import { coverageOption, hostsOption, osOption, probesOption, type Coverage, type Group } from './charts';

const DEFAULTS = { by: 'role' };

export function Charts({ groups, by: names, coverage }: {
  groups: Record<string, Group[]>; by: [string, string][]; coverage: Coverage;
}) {
  const [by, setBy] = useState(DEFAULTS.by);
  useEffect(() => {
    const s = getState(DEFAULTS);
    setBy(s.by in groups ? s.by : DEFAULTS.by);
  }, [groups]);
  const hosts = useRef<HTMLDivElement>(null);
  const os = useRef<HTMLDivElement>(null);
  const cover = useRef<HTMLDivElement>(null);
  const probes = useRef<HTMLDivElement>(null);
  useEChart(hosts, (t) => hostsOption(groups[by], t), [by, groups]);
  useEChart(os, (t) => osOption(coverage, t), [coverage]);
  useEChart(cover, (t) => coverageOption(coverage, t), [coverage]);
  useEChart(probes, (t) => probesOption(coverage, t), [coverage]);
  const choose = (v: string) => { setBy(v); setState({ by: v }, DEFAULTS); };
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <Frame id="chart-hosts" title="Machines by group" label="Bar chart of machines by the chosen grouping" height="h-80" boxRef={hosts}
        controls={<Select id="group-by" label="Group by" value={by} options={names} onChange={choose} />}>
        <ul className="sr-only">{groups[by].map((g) => <li key={g.key}>{g.key}: {g.value}</li>)}</ul>
      </Frame>
      <Frame id="chart-os" title="Operating systems and architectures" label="Sunburst of OS families and CPU architectures" height="h-80" boxRef={os}>
        <ul className="sr-only">{coverage.os.map((o) => <li key={o.name}>{o.name}: {o.value} ({o.children.map((c) => `${c.name} ${c.value}`).join(', ')})</li>)}</ul>
      </Frame>
      <Frame id="chart-coverage" title="Agent and paging coverage by role" label="Bars of machines, agents and paging machines per role" height="h-80" boxRef={cover}>
        <ul className="sr-only">{coverage.roles.map((r, i) => <li key={r.key}><a href={r.href}>{r.key}</a>: {coverage.hostsByRole[i]} machines, {coverage.agentsByRole[i]} with an agent, {coverage.pagingByRole[i]} may page</li>)}</ul>
      </Frame>
      <Frame id="chart-probes" title="External probes by kind" label="Bar chart of blackbox probes by kind" height="h-80" boxRef={probes}>
        <ul className="sr-only">{coverage.probes.map((p) => <li key={p.kind}>{p.kind}: {p.value}</li>)}</ul>
      </Frame>
    </div>
  );
}
