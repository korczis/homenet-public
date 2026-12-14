// The "break a part" simulator's model: what a failure silences, in which order, and when who
// gets paged. A pure function of the pipeline graph (src/lib/model.mjs pipeline()), the failed
// part and the timings, so the browser and the unit tests compute the same timeline.
//
// The timings default to the repository's own configuration: Prometheus scrapes and evaluates
// every 30 s (observability/generated/prometheus.yml), Alertmanager waits 30 s before the first
// message of a group (alertmanager.yml group_wait), HostDown holds for 3 min before it fires
// (rules/homenet.rules.yml), and the watchdog checks every minute, pages after 3 failed checks
// in a row or 5 minutes without the Watchdog heartbeat (observability/watchdog/watchdog.py).
// The reader changes the hold; the rest is fixed by the design.
import { pipelineImpact } from '../../../src/lib/model.mjs';

export type Part = { id: string; label: string; group: string; host: string; text: string };
export type Edge = { from: string; to: string; label: string; kind: string };
export type Pipeline = { nodes: Part[]; edges: Edge[] };

export const TIMING = { scrape: 30, hold: 180, groupWait: 30, checkEvery: 60, checkFails: 3, silence: 300, deliver: 5 };
export type Timing = typeof TIMING;

// The holds a rule of this repository waits before it fires, in seconds, as the reader may pick.
export const HOLDS = [0, 60, 180, 300, 900];

export type Kind = 'break' | 'silent' | 'detect' | 'page' | 'lost';
export interface Event { t: number; kind: Kind; parts: string[]; text: string }
export interface Timeline {
  notifiedBy: string; down: string[]; silent: string[]; events: Event[];
  silentAt: Record<string, number>; pagedAt: number | null; path: string[]; end: number;
}

// m:ss, the way the timeline reads.
export const clock = (t: number) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;

const names = (p: Pipeline, ids: string[]) => ids.map((id) => p.nodes.find((n) => n.id === id)!.label).join(', ');

// The data edges from `from` to the sink through parts that still work: the way the page travels.
function pathToSink(p: Pipeline, from: string, dead: Set<string>) {
  const data = p.edges.filter((e) => e.kind !== 'watch');
  const sink = p.nodes.find((x) => !data.some((e) => e.from === x.id))!.id;
  const prev = new Map<string, string>([[from, '']]);
  for (const queue = [from]; queue.length;) {
    const at = queue.shift()!;
    for (const e of data) {
      if (e.from === at && !dead.has(e.to) && !prev.has(e.to)) { prev.set(e.to, at); queue.push(e.to); }
    }
  }
  const path: string[] = [];
  for (let at = prev.has(sink) ? sink : ''; at; at = prev.get(at)!) path.unshift(at);
  return path;
}

export function timeline(p: Pipeline, failed: string, timing: Timing = TIMING): Timeline {
  const r = pipelineImpact(p, failed) as { down: string[]; silent: string[]; notifiedBy: string };
  const none: Timeline = { ...r, events: [], silentAt: {}, pagedAt: null, path: [], end: 0 };
  if (!r.down.length) return none;
  const down = new Set(r.down);
  const silent = new Set(r.silent);
  const data = p.edges.filter((e) => e.kind !== 'watch');
  // A silent part goes quiet one scrape after the last part that feeds it went quiet (the
  // pipeline is a DAG over its data edges, so the relaxation settles).
  const silentAt: Record<string, number> = Object.fromEntries(r.down.map((id) => [id, 0]));
  for (let grew = true; grew;) {
    grew = false;
    for (const e of data) {
      if (e.from in silentAt && silent.has(e.to) && !down.has(e.to) && (silentAt[e.to] ?? -1) < silentAt[e.from] + timing.scrape) {
        silentAt[e.to] = silentAt[e.from] + timing.scrape;
        grew = true;
      }
    }
  }
  const events: Event[] = [{ t: 0, kind: 'break', parts: r.down, text: `Broken: ${names(p, r.down)}.` }];
  const quiet = [...new Set(Object.values(silentAt))].filter((t) => t > 0).sort((a, b) => a - b);
  for (const t of quiet) {
    const parts = Object.keys(silentAt).filter((id) => silentAt[id] === t);
    events.push({ t, kind: 'silent', parts, text: `Silent, nothing new arrives: ${names(p, parts)}.` });
  }
  const watch = p.edges.filter((e) => e.kind === 'watch' && !down.has(e.from));
  const store = p.nodes.find((n) => n.group === 'store' && !down.has(n.id))?.id;
  let detectAt = timing.scrape + timing.hold;
  let detector = store;
  let how = `an alert rule has held for ${clock(timing.hold)} and fires`;
  if (r.notifiedBy === 'the watchdog') {
    const hard = watch.some((e) => down.has(e.to));
    detectAt = hard ? timing.checkEvery * timing.checkFails : timing.silence;
    detector = watch[0].from;
    how = hard ? `${timing.checkFails} checks in a row have failed` : `no heartbeat for ${clock(timing.silence)}`;
  }
  const pagedAt = detectAt + (r.notifiedBy === 'the watchdog' ? 0 : timing.groupWait) + timing.deliver;
  let path: string[] = [];
  if (r.notifiedBy === 'nobody') {
    events.push({ t: pagedAt, kind: 'lost', parts: [], text: `Nobody is paged: every way to the phone runs through ${names(p, r.down)}.` });
  } else {
    events.push({ t: detectAt, kind: 'detect', parts: [detector!], text: `${names(p, [detector!])}: ${how}.` });
    path = pathToSink(p, detector!, silent);
    events.push({ t: pagedAt, kind: 'page', parts: path, text: `The phone is paged by ${r.notifiedBy}, through ${names(p, path)}.` });
  }
  return { ...r, events, silentAt, pagedAt: r.notifiedBy === 'nobody' ? null : pagedAt, path, end: Math.ceil((pagedAt + 60) / 30) * 30 };
}

// What every failure does, for the table under the simulator: one row per part and machine.
export function everyFailure(p: Pipeline, options: [string, string][], timing: Timing = TIMING) {
  return options.map(([id, text]) => {
    const t = timeline(p, id, timing);
    return { id, text, silent: t.silent.filter((x) => !t.down.includes(x)).length, notifiedBy: t.notifiedBy, pagedAt: t.pagedAt };
  });
}
