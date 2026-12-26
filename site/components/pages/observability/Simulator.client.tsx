'use client';
// The hero of the Observability page: break a part of the monitoring pipeline and watch who
// finds out. The graph (a GraphSpec drawn by the viz layer's graph component) is laid out in
// layers from the top down by ELK at build time, its lines at right angles round the parts, each label
// on its line (scripts/elk-layout.mjs); a chosen failure marks what breaks, and as the clock runs, what goes silent
// and the way the page travels to the phone. The timeline lists the same moments.
// Parameters in the URL: break, part, hold (how long a rule holds), at (the clock, in seconds).
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Select } from '../../viz/Controls';
import { Graph, type GraphSpec, type Marks } from '../../viz/Graph.client';
import { reducedMotion } from '../../viz/layer.client';
import { getState, setState } from '../../viz/url-state.client';
import { HOLDS, TIMING, clock, timeline, type Kind, type Pipeline } from './timeline';
import { Button } from '../../ui/Button';
import { Bi } from '../../ui/Bi';

const DEFAULTS = { break: '', part: '', hold: String(TIMING.hold), at: '' };
type State = typeof DEFAULTS;

const DOT: Record<Kind, string> = {
  break: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300',
  silent: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300',
  detect: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300',
  page: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
  lost: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300',
};

export function Simulator({ p, spec, options }: { p: Pipeline; spec: GraphSpec; options: [string, string][] }) {
  // The box takes the graph's own proportions, so the fitted graph fills it with no empty band
  // above or below; min and max heights keep it legible.
  const wide = spec.layouts.preset.wide;
  const aspect = (wide.width / wide.height).toFixed(3);
  const [state, set] = useState<State>(DEFAULTS);
  const [playing, setPlaying] = useState(false);
  const update = useCallback((next: Partial<State>) => set((s) => {
    const merged = { ...s, ...next };
    setState(merged, DEFAULTS);
    return merged;
  }), []);
  useEffect(() => {
    const s = getState(DEFAULTS);
    set({
      break: options.some(([v]) => v === s.break) ? s.break : '',
      part: p.nodes.some((n) => n.id === s.part) ? s.part : '',
      hold: HOLDS.map(String).includes(s.hold) ? s.hold : DEFAULTS.hold,
      at: /^\d+$/.test(s.at) ? s.at : '',
    });
  }, [options, p]);
  const tl = useMemo(() => timeline(p, state.break, { ...TIMING, hold: Number(state.hold) }), [p, state.break, state.hold]);
  const at = state.at === '' ? tl.end : Math.min(Number(state.at), tl.end);
  const part = p.nodes.find((n) => n.id === state.part);

  // The failure at the clock: broken parts, what has gone silent by now, the page's way; the
  // chosen part labels its edges (watch lines stay quiet until their part is chosen).
  const marks = useMemo(() => {
    const nodes: Record<string, string[]> = {};
    const edges: Record<string, string[]> = {};
    const add = (to: Record<string, string[]>, id: string, mark: string) => { (to[id] ||= []).push(mark); };
    for (const id of tl.down) add(nodes, id, 'broken');
    for (const [id, t] of Object.entries(tl.silentAt)) if (t <= at) add(nodes, id, 'silent');
    const paged = tl.pagedAt !== null && at >= tl.pagedAt;
    for (const e of spec.edges) {
      if (e.source === state.part || e.target === state.part) add(edges, e.id, 'labelled');
      if (paged && tl.path.some((id, i) => i && tl.path[i - 1] === e.source && id === e.target)) add(edges, e.id, 'hit');
    }
    if (paged) for (const id of tl.path) add(nodes, id, 'hit');
    return { nodes, edges } as Marks;
  }, [spec, tl, at, state.part]);
  const on = useMemo(() => ({ node: (id: string) => update({ part: id }) }), [update]);

  // Play runs the clock from the break to a minute after the page; reduced motion jumps there.
  useEffect(() => {
    if (!playing) return undefined;
    if (reducedMotion()) {
      update({ at: '' });
      setPlaying(false);
      return undefined;
    }
    let t = 0;
    const step = Math.max(5, Math.round(tl.end / 300) * 5);
    const id = setInterval(() => {
      t = Math.min(tl.end, t + step);
      update({ at: t >= tl.end ? '' : String(t) });
      if (t >= tl.end) setPlaying(false);
    }, 40);
    return () => clearInterval(id);
  }, [playing, tl.end, update]);

  const tone = tl.notifiedBy === 'nobody' ? 'bg-red-50 text-red-800 dark:bg-gray-800 dark:text-red-400'
    : tl.down.length ? 'bg-yellow-50 text-yellow-800 dark:bg-gray-800 dark:text-yellow-300'
      : 'bg-primary-50 text-primary-800 dark:bg-gray-800 dark:text-primary-400';
  const controls = (
    <>
      <Select id="break" label="Break" value={state.break} options={[['', 'nothing'], ...options]}
        onChange={(v) => update({ break: v, at: '' })} />
      <Select id="hold" label="A rule holds" value={state.hold} options={HOLDS.map((h) => [String(h), clock(h)])}
        onChange={(v) => update({ hold: v, at: '' })} />
    </>
  );
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <div className="xl:col-span-2" style={{ '--graph-aspect': aspect } as CSSProperties}>
        <Graph id="pipeline" title="Break a part and see who finds out" controls={controls} spec={spec} layout="preset" marks={marks} on={on}
          label="Graph of the monitoring pipeline; a chosen failure marks what breaks, what goes silent and the way the page travels"
          height="aspect-(--graph-aspect) max-h-[42rem] min-h-[16rem]">
          <ul>{p.nodes.map((n) => <li key={n.id}>{n.label} on {n.host}: {n.text}</li>)}</ul>
        </Graph>
      </div>
      <div className="space-y-4">
        <div id="pipeline-result" aria-live="polite" className={`rounded-lg p-4 text-sm ${tone}`} role="status" data-impact={tl.down.length ? tl.notifiedBy : 'none'}>
          {tl.down.length ? (
            <>
              <p className="mb-1">Broken: <b>{tl.down.map((id) => p.nodes.find((n) => n.id === id)!.label).join(', ')}</b>.</p>
              <p className="mb-1">Goes silent: {tl.silent.filter((id) => !tl.down.includes(id)).map((id) => p.nodes.find((n) => n.id === id)!.label).join(', ') || 'nothing else'}.</p>
              <p>Who finds out: <b>{tl.notifiedBy}</b>{tl.pagedAt === null ? '' : `, ${clock(tl.pagedAt)} after the break`}.</p>
            </>
          ) : <Bi muted={false}
            cs="Nic není rozbité: každé číslo přitéká a alert by se dostal na telefon přes alertovací pipeline. Vyber část k rozbití, nebo na ni klikni a přečti si, co dělá."
            en="Nothing is broken: every number flows in, and an alert would reach the phone through the alert pipeline. Pick a part to break, or click one to read what it does." />}
        </div>
        <div id="pipeline-panel" hidden={!part} aria-live="polite" className="rounded-lg bg-white p-4 shadow-sm sm:p-6 dark:bg-gray-800">
          {part ? (
            <>
              <div className="mb-2 flex items-start justify-between gap-2">
                <h3 className="text-xl font-bold text-gray-900 dark:text-white" data-part-title>{part.label}</h3>
                <button type="button" id="part-close" aria-label="Close the part" onClick={() => update({ part: '' })}
                  className="rounded-lg p-1.5 text-sm text-gray-400 hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-gray-700 dark:hover:text-white">✕</button>
              </div>
              <p className="mb-1 text-sm text-gray-500 dark:text-gray-400">runs on {part.host}</p>
              <p className="text-base text-gray-500 dark:text-gray-400">{part.text}</p>
            </>
          ) : null}
        </div>
      </div>
      <div>
        <div className="rounded-lg bg-white p-4 shadow-sm sm:p-6 dark:bg-gray-800">
          <h3 className="mb-2 text-xl font-bold leading-none text-gray-900 dark:text-white">What happens, minute by minute</h3>
          {tl.events.length ? (
            <>
              <div className="mb-4 flex items-center gap-3">
                <Button id="play" onClick={() => setPlaying(true)} disabled={playing}>{playing ? 'Playing' : 'Play'}</Button>
                <label htmlFor="at" className="sr-only">Time after the break</label>
                <input type="range" id="at" min={0} max={tl.end} step={5} value={at}
                  onChange={(e) => update({ at: Number(e.target.value) >= tl.end ? '' : e.target.value })}
                  className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-gray-200 dark:bg-gray-700" />
                <span className="text-sm font-medium tabular-nums text-gray-900 dark:text-white" data-clock>{clock(at)}</span>
              </div>
              <ol id="pipeline-timeline" className="relative ms-3 border-s border-gray-200 dark:border-gray-700">
                {tl.events.map((e) => (
                  <li key={`${e.kind}-${e.t}`} className="mb-6 ms-6" data-event={e.kind} data-past={String(e.t <= at)}>
                    <span className={`absolute -start-3 flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold ring-8 ring-white dark:ring-gray-800 ${e.t <= at ? DOT[e.kind] : 'bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400'}`}>{e.kind[0].toUpperCase()}</span>
                    <time className="mb-1 block text-sm font-normal leading-none text-gray-500 dark:text-gray-400">{clock(e.t)}</time>
                    <p className={`text-sm ${e.t <= at ? 'text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-400'}`}>{e.text}</p>
                  </li>
                ))}
              </ol>
            </>
          ) : <p className="text-sm text-gray-500 dark:text-gray-400"><Bi cs="Rozbij část a sleduj vteřinu po vteřině, co ztichne a kdy koho vzbudí." en="Break a part to see, second by second, what goes silent and when who gets paged." /></p>}
        </div>
      </div>
    </div>
  );
}
