'use client';
// The split-horizon simulator of the DNS page: pick a client, the name it asks for and which
// resolvers are down; the page answers by view (LAN or tailnet), fails over to the next resolver,
// names the subnet router a LAN-only target is reached through, and animates the query's path
// leg by leg (drawn at once, without motion, under prefers-reduced-motion). State in the URL.
import { useEffect, useRef, useState } from 'react';
import { dnsAnswer } from '../../../src/lib/model.mjs';
import { Checkbox, Select } from '../../viz/Controls';
import { Frame } from '../../viz/Frame.client';
import { getState, setState } from '../../viz/url-state.client';
import { LINK } from '../../sections/Rich';
import { Card } from '../../ui/Card';
import { Note } from '../../ui/Tone';

type Host = { name: string; attachment: string; tailnet: boolean };
type Dns = { zone: string; resolvers: string[]; upstream: string[]; views: string[] };
type Answer = { view: string; resolver: string | null; fqdn: string; answer: string; via: string | null };
type Leg = { from: string; to: string; kind: 'fail' | 'query' | 'answer' | 'connect'; text: string };
type Point = { x: number; y: number };

const W = 800;
const H = 400;
const LEG_MS = 1100;
const PAUSE_MS = 1400;
const STROKE: Record<Leg['kind'], string> = {
  fail: 'stroke-red-500', query: 'stroke-primary-600 dark:stroke-primary-400', answer: 'stroke-green-600 dark:stroke-green-400', connect: 'stroke-purple-600 dark:stroke-purple-400',
};
const FILL: Record<Leg['kind'], string> = {
  fail: 'fill-red-500', query: 'fill-primary-600 dark:fill-primary-400', answer: 'fill-green-600 dark:fill-green-400', connect: 'fill-purple-600 dark:fill-purple-400',
};

// The legs of one resolution: the resolvers that time out, the question, the answer, and the
// connection the answer leads to (through the subnet router when the target is LAN-only).
function legsOf(client: string, target: string, dns: Dns, r: Answer): Leg[] {
  const tried = dns.resolvers.slice(0, r.resolver ? dns.resolvers.indexOf(r.resolver) : undefined);
  const legs: Leg[] = tried.map((x) => ({ from: 'client', to: x, kind: 'fail', text: `${client} asks ${x}: no reply, it is down; the query times out.` }));
  if (!r.resolver) return legs;
  legs.push({ from: 'client', to: r.resolver, kind: 'query', text: `${client} asks ${r.resolver} for ${r.fqdn}; the question arrives from the ${r.view}.` });
  legs.push({ from: r.resolver, to: 'client', kind: 'answer', text: `${r.resolver} answers from the ${r.view} view: ${r.answer}.` });
  if (r.via) {
    legs.push({ from: 'client', to: r.via, kind: 'connect', text: `${client} connects over the tailnet to the subnet router ${r.via}.` });
    legs.push({ from: r.via, to: 'target', kind: 'connect', text: `${r.via} forwards the connection to ${target} on the LAN.` });
  } else {
    legs.push({ from: 'client', to: 'target', kind: 'connect', text: `${client} connects to ${target} at ${r.answer}.` });
  }
  return legs;
}

export function Simulator({ hosts, dns, files, client: client0, target: target0 }: {
  hosts: Host[]; dns: Dns; files: Record<string, string>; client: string; target: string;
}) {
  const names = hosts.map((h) => h.name);
  const defaults = { client: client0, target: target0, down: [] as string[] };
  const [s, set] = useState(defaults);
  const [motion, setMotion] = useState(true);
  const [step, setStep] = useState(-1);
  const dot = useRef<SVGCircleElement>(null);
  const dotText = useRef<SVGTextElement>(null);

  useEffect(() => {
    const q = getState(defaults);
    set({
      client: names.includes(q.client) ? q.client : client0,
      target: names.includes(q.target) ? q.target : target0,
      down: q.down.filter((r) => dns.resolvers.includes(r)),
    });
    setMotion(!matchMedia('(prefers-reduced-motion: reduce)').matches);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const update = (patch: Partial<typeof defaults>) => {
    const next = { ...s, ...patch };
    set(next);
    setState(next, defaults);
  };

  const r = dnsAnswer({ hosts, dns }, s as { client: string; target: string; down: never[] }) as Answer;
  const legs = legsOf(s.client, s.target, dns, r);
  const pos: Record<string, Point> = { client: { x: 100, y: 200 }, upstream: { x: 700, y: 70 }, target: { x: 700, y: 310 } };
  dns.resolvers.forEach((x, i) => { pos[x] = { x: 400, y: dns.resolvers.length > 1 ? 110 + (180 * i) / (dns.resolvers.length - 1) : 200 }; });
  if (dns.resolvers.includes(s.target)) pos.target = pos[s.target];
  const key = `${s.client}|${s.target}|${s.down.join(',')}`;

  // One animation loop per resolution: a dot runs each leg in turn, then pauses and repeats.
  useEffect(() => {
    if (!motion) { setStep(legs.length); return undefined; }
    const t0 = performance.now();
    const cycle = legs.length * LEG_MS + PAUSE_MS;
    let frame = 0;
    let shown = -2;
    const tick = (now: number) => {
      const t = (now - t0) % cycle;
      const i = Math.min(Math.floor(t / LEG_MS), legs.length);
      if (i !== shown) { shown = i; setStep(i); }
      const leg = legs[i];
      const c = dot.current!;
      c.style.visibility = leg ? 'visible' : 'hidden';
      dotText.current!.style.visibility = c.style.visibility;
      if (leg) {
        const k = Math.min(1, (t - i * LEG_MS) / (LEG_MS * 0.85)) * (leg.kind === 'fail' ? 0.8 : 1);
        const a = pos[leg.from];
        const b = pos[leg.to];
        const x = a.x + (b.x - a.x) * k;
        const y = a.y + (b.y - a.y) * k;
        c.setAttribute('cx', String(x));
        c.setAttribute('cy', String(y));
        c.setAttribute('class', FILL[leg.kind]);
        dotText.current!.setAttribute('x', String(x));
        dotText.current!.setAttribute('y', String(y - 14));
        dotText.current!.textContent = leg.kind === 'query' ? `${r.fqdn}?` : leg.kind === 'answer' ? r.answer : leg.kind === 'fail' ? 'timeout' : '';
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, motion]);

  const node = (id: string, label: string, sub: string, tone: string, crossed = false) => {
    const p = pos[id];
    return (
      <g key={id} data-node={id}>
        <circle cx={p.x} cy={p.y} r={22} className={tone} />
        {crossed ? <path d={`M${p.x - 16} ${p.y - 16} L${p.x + 16} ${p.y + 16} M${p.x + 16} ${p.y - 16} L${p.x - 16} ${p.y + 16}`} className="stroke-red-600" strokeWidth={5} /> : null}
        <text x={p.x} y={p.y + 40} textAnchor="middle" className="fill-gray-900 text-[15px] font-semibold dark:fill-white">{label}</text>
        <text x={p.x} y={p.y + 58} textAnchor="middle" className="fill-gray-500 text-[13px] dark:fill-gray-400">{sub}</text>
      </g>
    );
  };
  const line = (a: Point, b: Point, k: string, cls: string, dash?: string) => <line key={k} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={cls} strokeWidth={2} strokeDasharray={dash} />;
  const viewTone = r.view === 'tailnet' ? 'fill-green-600 dark:fill-green-500' : 'fill-primary-600 dark:fill-primary-500';
  const targetIsResolver = dns.resolvers.includes(s.target);

  const controls = (
    <>
      <Select id="dns-client" label="Client" options={names} value={s.client} onChange={(client) => update({ client })} />
      <Select id="dns-target" label="Asks for" options={names} value={s.target} onChange={(target) => update({ target })} />
      <div className="flex flex-wrap gap-3" role="group" aria-label="Resolvers down">
        {dns.resolvers.map((x) => (
          <Checkbox key={x} name="down" value={x} text={`${x} down`} checked={s.down.includes(x)}
            onChange={(on) => update({ down: dns.resolvers.filter((y) => (y === x ? on : s.down.includes(y))) })} />
        ))}
      </div>
    </>
  );
  return (
    <>
      <Frame id="dns-sim" title="Split-horizon simulator" label="Animation of a DNS question and its answer" height="h-[20rem] sm:h-[26rem]" controls={controls}
        boxProps={{ 'data-view': r.view, 'data-resolver': r.resolver || '', 'data-motion': motion ? 'animated' : 'static', 'data-step': String(step), 'data-legs': String(legs.length) }}>
        <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
          {dns.resolvers.map((x) => line(pos.client, pos[x], `c-${x}`, 'stroke-gray-200 dark:stroke-gray-700'))}
          {dns.resolvers.map((x) => line(pos[x], pos.upstream, `u-${x}`, 'stroke-gray-200 dark:stroke-gray-700', '4 6'))}
          {legs.map((l, i) => (motion ? i < step : true) ? line(pos[l.from], pos[l.to], `leg-${i}`, `${STROKE[l.kind]} opacity-70`, l.kind === 'fail' ? '6 6' : undefined) : null)}
          {node('client', s.client, `${r.view} view`, viewTone)}
          {dns.resolvers.map((x) => node(x, x, s.down.includes(x) ? 'down' : 'Unbound', 'fill-orange-500', s.down.includes(x)))}
          {node('upstream', dns.upstream.join(' / '), `only names outside ${dns.zone}`, 'fill-gray-300 dark:fill-gray-600')}
          {targetIsResolver ? null : node('target', `${s.target}.${dns.zone}`, 'the target', 'fill-purple-600 dark:fill-purple-500')}
          <circle ref={dot} r={9} cx={pos.client.x} cy={pos.client.y} style={{ visibility: 'hidden' }} />
          <text ref={dotText} textAnchor="middle" className="fill-gray-900 text-[13px] dark:fill-white" style={{ visibility: 'hidden' }} />
        </svg>
      </Frame>
      <div id="dns-answer" aria-live="polite">
        <div data-answer={r.resolver ? r.view : 'none'}>
          {r.resolver ? (
            <Note>
              <b>{s.client}</b> asks <b>{r.resolver}</b> for <code>{r.fqdn}</code>. The question arrives from the <b>{r.view}</b>, so the <b>{r.view}</b> view answers with {r.answer}
              {r.via ? <>, reached through the subnet router <b>{r.via}</b></> : null}.
            </Note>
          ) : (
            <Note tone="yellow"><b>{s.client}</b> asks for <code>{r.fqdn}</code>: {r.answer}.</Note>
          )}
        </div>
      </div>
      <Card title="The query, leg by leg" subtitle={motion ? 'The animation above runs these legs in turn; the current one is marked.' : 'Reduced motion is on: every leg is drawn at once.'}>
        <ol className="ml-5 list-decimal space-y-1 text-sm text-gray-900 dark:text-white" id="dns-legs">
          {legs.map((l, i) => (
            <li key={i} data-leg={l.kind} aria-current={motion && i === step ? 'step' : undefined}
              className={motion && i === step ? 'font-semibold text-primary-700 dark:text-primary-400' : ''}>{l.text}</li>
          ))}
          {r.resolver ? null : <li data-leg="none">Every resolver is down: {s.client} gets no answer, and the name does not resolve.</li>}
        </ol>
        <p className="mt-4 text-sm text-gray-500 dark:text-gray-400">
          The machines: <a className={LINK} href={files[s.client]}>{s.client}</a> asks, <a className={LINK} href={files[s.target]}>{s.target}</a> is asked for.
        </p>
      </Card>
    </>
  );
}
