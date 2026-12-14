'use client';
// The hero of the Observability page: break a part of the monitoring pipeline and watch who
// finds out. The graph is laid out in layers (barycenter order, the watchdog in its own lane;
// src/lib/model.mjs layered()); a chosen failure marks what breaks, and as the clock runs, what
// goes silent and the way the page travels to the phone. The timeline lists the same moments.
// Parameters in the URL: break, part, hold (how long a rule holds), at (the clock, in seconds).
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Select } from '../../viz/Controls';
import { Frame } from '../../viz/Frame.client';
import { onThemeChange, reducedMotion } from '../../viz/layer.client';
import { getState, setState } from '../../viz/url-state.client';
import { useGraph } from '../../viz/use-graph.client';
import { HOLDS, TIMING, clock, timeline, type Kind, type Pipeline } from './timeline';

// The room the labels take around the outermost nodes, in the layout's units.
const LABEL = { x: 200, y: 140 };

const DEFAULTS = { break: '', part: '', hold: String(TIMING.hold), at: '' };
type State = typeof DEFAULTS;

const DOT: Record<Kind, string> = {
  break: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300',
  silent: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300',
  detect: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300',
  page: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
  lost: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300',
};

export function Simulator({ p, positions, options }: {
  p: Pipeline; positions: Record<string, { x: number; y: number }>; options: [string, string][];
}) {
  const box = useRef<HTMLDivElement>(null);
  const elements = useMemo(() => [
    ...p.nodes.map((n) => ({ data: { id: n.id, label: `${n.label}\n${n.host}`, degree: 4 }, classes: `group-${n.group}` })),
    ...p.edges.map((e, i) => ({ data: { id: `p${i}`, source: e.from, target: e.to, kind: e.label }, classes: `kind-${e.kind}${e.kind === 'watch' ? '' : ' always-labelled'}` })),
  ], [p]);
  const cy = useGraph(box, elements, { name: 'preset', positions, fit: true, padding: 30, animate: false } as never);
  // The box takes the graph's own proportions (plus room for the labels), so the fitted graph
  // fills it with no empty band above or below; min and max heights keep it legible.
  const aspect = useMemo(() => {
    const xs = Object.values(positions).map((q) => q.x);
    const ys = Object.values(positions).map((q) => q.y);
    return ((Math.max(...xs) - Math.min(...xs) + LABEL.x) / (Math.max(...ys) - Math.min(...ys) + LABEL.y)).toFixed(3);
  }, [positions]);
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

  // Labels wrap (name, then host); the theme watcher restyles the graph, so wrap again after it.
  useEffect(() => {
    if (!cy) return undefined;
    cy.on('tap', 'node', (e) => update({ part: e.target.id() }));
    const wrap = () => cy.style().selector('node').style({ 'text-wrap': 'wrap' }).update();
    wrap();
    return onThemeChange(wrap);
  }, [cy, update]);

  // The chosen part labels its edges; watch lines stay quiet until their part is chosen.
  useEffect(() => {
    if (!cy) return;
    cy.edges().removeClass('labelled');
    if (state.part) cy.getElementById(state.part).connectedEdges().addClass('labelled');
  }, [cy, state.part]);

  // The failure at the clock: broken parts, what has gone silent by now, the page's way.
  useEffect(() => {
    if (!cy) return;
    cy.elements().removeClass('silent broken hit');
    for (const id of tl.down) cy.getElementById(id).addClass('broken');
    for (const [id, t] of Object.entries(tl.silentAt)) if (t <= at) cy.getElementById(id).addClass('silent');
    if (tl.pagedAt !== null && at >= tl.pagedAt) {
      tl.path.forEach((id, i) => {
        cy.getElementById(id).addClass('hit');
        if (i) cy.edges(`[source = "${tl.path[i - 1]}"][target = "${id}"]`).addClass('hit');
      });
    }
  }, [cy, tl, at]);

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
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
      <div className="xl:col-span-2" style={{ '--graph-aspect': aspect } as CSSProperties}>
        <Frame id="pipeline" title="Break a part and see who finds out" controls={controls} boxRef={box}
          label="Graph of the monitoring pipeline; a chosen failure marks what breaks, what goes silent and the way the page travels"
          height="aspect-(--graph-aspect) max-h-[30rem] min-h-[16rem]">
          <ul className="sr-only">{p.nodes.map((n) => <li key={n.id}>{n.label} on {n.host}: {n.text}</li>)}</ul>
        </Frame>
      </div>
      <div className="space-y-4">
        <div id="pipeline-result" aria-live="polite" className={`rounded-lg p-4 text-sm ${tone}`} role="status" data-impact={tl.down.length ? tl.notifiedBy : 'none'}>
          {tl.down.length ? (
            <>
              <p className="mb-1">Broken: <b>{tl.down.map((id) => p.nodes.find((n) => n.id === id)!.label).join(', ')}</b>.</p>
              <p className="mb-1">Goes silent: {tl.silent.filter((id) => !tl.down.includes(id)).map((id) => p.nodes.find((n) => n.id === id)!.label).join(', ') || 'nothing else'}.</p>
              <p>Who finds out: <b>{tl.notifiedBy}</b>{tl.pagedAt === null ? '' : `, ${clock(tl.pagedAt)} after the break`}.</p>
            </>
          ) : 'Nothing is broken: every number flows in, and an alert would reach the phone through the alert pipeline. Pick a part to break, or click one to read what it does.'}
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
        <div className="rounded-lg bg-white p-4 shadow-sm sm:p-6 dark:bg-gray-800">
          <h3 className="mb-2 text-xl font-bold leading-none text-gray-900 dark:text-white">What happens, minute by minute</h3>
          {tl.events.length ? (
            <>
              <div className="mb-4 flex items-center gap-3">
                <button type="button" id="play" onClick={() => setPlaying(true)} disabled={playing}
                  className="inline-flex items-center rounded-lg bg-primary-700 px-3 py-2 text-sm font-medium text-white hover:bg-primary-800 focus:ring-4 focus:ring-primary-300 disabled:opacity-50 dark:bg-primary-600 dark:hover:bg-primary-700 dark:focus:ring-primary-800">
                  {playing ? 'Playing' : 'Play'}
                </button>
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
          ) : <p className="text-sm text-gray-500 dark:text-gray-400">Break a part to see, second by second, what goes silent and when who gets paged.</p>}
        </div>
      </div>
    </div>
  );
}
