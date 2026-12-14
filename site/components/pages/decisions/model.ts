// The Decisions page's model: every ADR and consensus round as the explorer shows them, each
// voice with the verdict buckets its verdicts fall into (src/lib/model.mjs verdictTally decides
// the bucket), and the ECharts option of the verdicts per round. Pure, so the server derives the
// props and the unit tests check the option.
import { verdictTally } from '../../../src/lib/model.mjs';
import type { Theme } from '../../viz/layer.client';

type Voice = { kind: string; verdicts: string };
type Round = { date: string; resolutions: number; voices: Voice[] };

// The buckets, in the order verdictTally counts them.
export const BUCKETS = Object.keys(verdictTally({ voices: [] }));

// A Markdown link of the private repository is kept as its text: the site does not serve it.
export const unlink = (s: string) => s.replace(/\[([^\]]+)\]\((?![a-z]+:|#)[^)]*\)/g, '$1');

export interface RoundView {
  n: string; date: string; resolutions: number; href: string; tally: Record<string, number>;
  voices: { kind: string; verdicts: string; buckets: string[] }[];
}

export function roundView(round: Round, n: string, href: string): RoundView {
  const voices = round.voices.map((v) => {
    const one = (verdict: string) => verdictTally({ voices: [{ kind: v.kind, verdicts: verdict }] }) as Record<string, number>;
    const buckets = [...new Set(v.verdicts.split(' / ').flatMap((x) => BUCKETS.filter((b) => one(x)[b])))];
    return { kind: unlink(v.kind), verdicts: unlink(v.verdicts), buckets };
  });
  return { n, date: round.date, resolutions: round.resolutions, href, tally: verdictTally(round) as Record<string, number>, voices };
}

// The palette slot of a bucket: green approves, yellow asks for changes, red disagrees, pink
// gave no verdict, blue is the owner's decision. The legend names each.
const SLOT: Record<string, number> = { approve: 2, changes: 3, disagree: 7, none: 4, decision: 0 };

// Stacked bars of verdicts per round; the chosen bucket stays opaque.
export function verdictsOption(rounds: RoundView[], verdict: string, t: Theme) {
  return {
    tooltip: { trigger: 'axis', backgroundColor: t.surface, borderColor: t.grid, textStyle: { color: t.ink } },
    legend: { textStyle: { color: t.muted }, top: 0 },
    grid: { left: 40, right: 16, top: 40, bottom: 40 },
    xAxis: { type: 'category', data: rounds.map((r) => `round ${r.n} (${r.date})`), axisLine: { lineStyle: { color: t.grid } }, axisLabel: { color: t.muted } },
    yAxis: { type: 'value', minInterval: 1, axisLabel: { color: t.muted }, splitLine: { lineStyle: { color: t.grid } } },
    series: BUCKETS.map((b) => ({
      type: 'bar', stack: 'v', name: b, barMaxWidth: 64, cursor: 'pointer',
      itemStyle: { color: t.palette[SLOT[b]], opacity: !verdict || verdict === b ? 1 : 0.25 },
      data: rounds.map((r) => ({ value: r.tally[b], bucket: b, round: r.n })),
    })),
  };
}
