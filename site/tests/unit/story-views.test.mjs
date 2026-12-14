// The pure parts of the Observability, Decisions, Compare and Install views: the "break a part"
// timeline, the chart options, the decision records and the installer walk-through. The client
// components that use them are covered in the browser (tests/e2e/); these check every branch of
// the model on the real export and on edge cases the export does not have.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { pipeline } from '../../src/lib/model.mjs';

const obsCharts = await import('../../components/pages/observability/charts.ts');
const { timeline, everyFailure, clock, TIMING, HOLDS } = await import('../../components/pages/observability/timeline.ts');
const { roundView, verdictsOption, unlink, BUCKETS } = await import('../../components/pages/decisions/model.ts');
const { marketOption } = await import('../../components/pages/compare/charts.ts');
const { sourceLines, stepRanges } = await import('../../components/pages/install/lines.ts');

const data = JSON.parse(readFileSync(new URL('../../../public/homenet.json', import.meta.url), 'utf8'));
const theme = { dark: false, palette: ['#1', '#2', '#3', '#4', '#5', '#6', '#7', '#8'], ink: '#i', muted: '#m', grid: '#g', surface: '#s' };
const p = pipeline(data);
const [core] = data.dns.resolvers;

describe('the break-a-part timeline', () => {
  it('has nothing to tell when nothing breaks', () => {
    expect(timeline(p, '')).toMatchObject({ notifiedBy: 'nothing to report', events: [], pagedAt: null, end: 0 });
    expect(clock(0)).toBe('0:00');
    expect(clock(185)).toBe('3:05');
    expect(HOLDS).toContain(TIMING.hold);
  });

  it('lets the watchdog page when its targets fail their checks', () => {
    const t = timeline(p, 'prometheus');
    expect(t.notifiedBy).toBe('the watchdog');
    expect(t.events[0]).toMatchObject({ t: 0, kind: 'break', parts: ['prometheus'] });
    expect(t.silentAt.alertmanager).toBe(TIMING.scrape);
    expect(t.silentAt.bridge).toBe(2 * TIMING.scrape);
    const detect = t.events.find((e) => e.kind === 'detect');
    expect(detect).toMatchObject({ t: TIMING.checkEvery * TIMING.checkFails, parts: ['watchdog'] });
    expect(t.pagedAt).toBe(detect.t + TIMING.deliver);
    expect(t.path).toEqual(['watchdog', 'ntfy', 'phone']);
    expect(t.end % 30).toBe(0);
    expect(t.end).toBeGreaterThan(t.pagedAt);
    expect(timeline(p, core).notifiedBy).toBe('the watchdog');
  });

  it('lets the watchdog page on a silent heartbeat when nothing it checks is down', () => {
    const shared = { ...p, nodes: p.nodes.map((n) => (['agents', 'probes'].includes(n.id) ? { ...n, host: 'x' } : n)) };
    const t = timeline(shared, 'x');
    expect(t.notifiedBy).toBe('the watchdog');
    expect(t.events.find((e) => e.kind === 'detect')).toMatchObject({ t: TIMING.silence });
    expect(t.events.find((e) => e.kind === 'detect').text).toContain('no heartbeat for 5:00');
  });

  it('pages through the alert pipeline after the rule holds, and follows the chosen hold', () => {
    const t = timeline(p, 'grafana');
    expect(t.notifiedBy).toBe('the alert pipeline');
    expect(t.pagedAt).toBe(TIMING.scrape + TIMING.hold + TIMING.groupWait + TIMING.deliver);
    expect(t.path[0]).toBe('prometheus');
    expect(t.path.at(-1)).toBe('phone');
    expect(timeline(p, 'grafana', { ...TIMING, hold: 900 }).pagedAt).toBe(TIMING.scrape + 900 + TIMING.groupWait + TIMING.deliver);
  });

  it('says that nobody is paged when the way to the phone is cut', () => {
    const t = timeline(p, 'ntfy');
    expect(t.notifiedBy).toBe('nobody');
    expect(t.pagedAt).toBe(null);
    expect(t.path).toEqual([]);
    expect(t.events.at(-1)).toMatchObject({ kind: 'lost' });
  });

  it('answers for every part and machine', () => {
    const rows = everyFailure(p, [['grafana', 'Grafana'], ['ntfy', 'ntfy'], [core, `the whole ${core} machine`]]);
    expect(rows.map((r) => r.notifiedBy)).toEqual(['the alert pipeline', 'nobody', 'the watchdog']);
    expect(rows[1].pagedAt).toBe(null);
    expect(rows[2].silent).toBeGreaterThanOrEqual(0);
  });
});

describe('the Observability charts', () => {
  const coverage = {
    roles: [{ key: 'server', href: 'role-server.html' }], hostsByRole: [2], agentsByRole: [1], pagingByRole: [1],
    os: [{ name: 'linux', value: 2, children: [{ name: 'arm64', value: 2 }] }], probes: [{ kind: 'http', value: 3 }],
  };

  it('builds every option from the props and the theme', () => {
    const hosts = obsCharts.hostsOption([{ key: 'server', value: 2, href: 'role-server.html' }], theme);
    expect(hosts.series[0].data).toEqual([{ value: 2, href: 'role-server.html' }]);
    expect(obsCharts.osOption(coverage, theme).series[0].nodeClick).toBe(false);
    expect(obsCharts.coverageOption(coverage, theme).series.map((s) => s.data[0].href)).toEqual(['role-server.html', 'role-server.html', 'role-server.html']);
    expect(obsCharts.probesOption(coverage, theme).series[0].data).toEqual([3]);
  });

  it('keeps the chosen severity opaque and colours an unknown one', () => {
    const a = { severities: ['page', 'odd'], groups: ['g'], matrix: [[1], [2]] };
    const all = obsCharts.alertsOption(a, '', theme);
    expect(all.series.map((s) => s.itemStyle)).toEqual([{ color: '#8', opacity: 1 }, { color: '#5', opacity: 1 }]);
    expect(all.series[1].data).toEqual([{ value: 2, severity: 'odd' }]);
    expect(obsCharts.alertsOption(a, 'page', theme).series[1].itemStyle.opacity).toBe(0.25);
  });
});

describe('the decision records', () => {
  it('reads every voice into its verdict buckets, links kept as text', () => {
    const round = { date: '2026-01-01', resolutions: 3, voices: [
      { kind: 'review', verdicts: 'approve / agree-with-changes' },
      { kind: 'decision', verdicts: 'go' },
      { kind: 'see [the file](review.md)', verdicts: 'none: refused' },
      { kind: 'peer', verdicts: 'disagree' },
    ] };
    const r = roundView(round, '1', 'round-1.html');
    expect(r.voices.map((v) => v.buckets)).toEqual([['approve', 'changes'], ['decision'], ['none'], ['disagree']]);
    expect(r.voices[2].kind).toBe('see the file');
    expect(r.tally).toEqual({ approve: 1, changes: 1, disagree: 1, none: 1, decision: 1 });
    expect(unlink('[a](https://x.y) and [b](#c)')).toBe('[a](https://x.y) and [b](#c)');
    const o = verdictsOption([r], 'none', theme);
    expect(o.series.map((s) => s.name)).toEqual(BUCKETS);
    expect(o.series.find((s) => s.name === 'none').itemStyle.opacity).toBe(1);
    expect(o.series.find((s) => s.name === 'approve').itemStyle).toEqual({ color: '#3', opacity: 0.25 });
    expect(o.series[0].data[0]).toEqual({ value: 1, bucket: 'approve', round: '1' });
    expect(o.xAxis.data).toEqual(['round 1 (2026-01-01)']);
  });
});

describe('the market chart', () => {
  it('draws the largest category on top and names its tools', () => {
    const cats = [{ key: 'a', value: 2, tools: ['x', 'y'] }, { key: 'b', value: 1, tools: ['z'] }];
    const o = marketOption(cats, 'b', theme);
    expect(o.yAxis.data).toEqual(['b', 'a']);
    expect(o.series[0].data.map((d) => [d.category, d.itemStyle.opacity])).toEqual([['b', 1], ['a', 0.25]]);
    expect(o.tooltip.formatter({ name: 'a' })).toBe('a: x; y');
    expect(marketOption(cats, '', theme).series[0].data.every((d) => d.itemStyle.opacity === 1)).toBe(true);
  });
});

describe('the installer walk-through', () => {
  const script = '#!/bin/sh\n# step: one\necho "a"\n\n# step: the owner two\necho "b"\n';

  it('splits the highlighted source into lines, blank ones kept', () => {
    const lines = sourceLines(script);
    expect(lines).toHaveLength(6);
    expect(lines[1]).toEqual([{ cls: 'sh-comment', text: '# step: one' }]);
    expect(lines[3]).toEqual([]);
  });

  it('gives each step the lines from its announcement to the next one', () => {
    const steps = [{ title: 'one', who: 'script' }, { title: 'missing', who: 'script' }, { title: 'the owner two', who: 'owner' }];
    expect(stepRanges(steps, script).map((s) => [s.from, s.to])).toEqual([[2, 4], [0, 0], [5, 6]]);
    expect(stepRanges(steps, null).map((s) => s.from)).toEqual([0, 0, 0]);
  });
});
