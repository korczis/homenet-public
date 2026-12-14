'use client';
// The Decisions explorer: the verdicts per round (a stacked bar chart), every ADR and every
// consensus round readable inline in Flowbite accordions, and the filters that tie them
// together. A bar, the verdict select or ?verdict= keeps the voices of one verdict; ?status=
// keeps the ADRs of one status; ?adr= and ?round= open (and scroll to) one record, so every
// view is a link. Every record and voice is in the static markup.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Card } from '../../ui/Card';
import { Badge } from '../../ui/Tone';
import { Select } from '../../viz/Controls';
import { Frame } from '../../viz/Frame.client';
import { getState, setState } from '../../viz/url-state.client';
import { useEChart } from '../../viz/use-echart.client';
import { BUCKETS, verdictsOption, type RoundView } from './model';

type Adr = { id: string; title: string; status: string; href: string };
const DEFAULTS = { verdict: '', status: '', adr: '', round: '' };
type State = typeof DEFAULTS;

const ITEM = 'flex w-full items-center justify-between gap-3 border border-gray-200 p-4 text-left font-medium text-gray-500 hover:bg-gray-100 focus:ring-4 focus:ring-gray-200 dark:border-gray-700 dark:text-gray-400 dark:hover:bg-gray-800 dark:focus:ring-gray-800';
const LINK = 'font-medium text-primary-700 hover:underline dark:text-primary-500';

function Item({ id, open, onToggle, head, children }: { id: string; open: boolean; onToggle: () => void; head: React.ReactNode; children: React.ReactNode }) {
  return (
    <div id={id} data-record={id} className="scroll-mt-24">
      <h4>
        <button type="button" aria-expanded={open} aria-controls={`${id}-body`} onClick={onToggle} className={`${ITEM}${open ? ' bg-gray-100 text-gray-900 dark:bg-gray-800 dark:text-white' : ''}`}>
          <span>{head}</span>
          <svg className={`h-3 w-3 shrink-0 ${open ? '' : 'rotate-180'}`} aria-hidden="true" fill="none" viewBox="0 0 10 6"><path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5 5 1 1 5" /></svg>
        </button>
      </h4>
      <div id={`${id}-body`} hidden={!open} className="border border-t-0 border-gray-200 p-4 dark:border-gray-700">{children}</div>
    </div>
  );
}

export function Explorer({ adrs, rounds, statuses }: { adrs: Adr[]; rounds: RoundView[]; statuses: string[] }) {
  const [state, set] = useState<State>(DEFAULTS);
  const update = useCallback((next: Partial<State>) => set((s) => {
    const merged = { ...s, ...next };
    setState(merged, DEFAULTS);
    return merged;
  }), []);
  useEffect(() => {
    const s = getState(DEFAULTS);
    const valid = {
      verdict: BUCKETS.includes(s.verdict) ? s.verdict : '',
      status: statuses.includes(s.status) ? s.status : '',
      adr: adrs.some((a) => a.id === s.adr) ? s.adr : '',
      round: rounds.some((r) => r.n === s.round) ? s.round : '',
    };
    set(valid);
    const target = valid.adr ? `adr-${valid.adr}` : valid.round ? `round-${valid.round}` : '';
    if (target) document.getElementById(target)!.scrollIntoView({ block: 'start' });
  }, [adrs, rounds, statuses]);
  const box = useRef<HTMLDivElement>(null);
  useEChart(box, (t) => verdictsOption(rounds, state.verdict, t), [rounds, state.verdict], (d) => {
    set((s) => {
      const merged = s.verdict === d.bucket ? { ...s, verdict: '' } : { ...s, verdict: String(d.bucket), round: String(d.round) };
      setState(merged, DEFAULTS);
      return merged;
    });
  });
  const keepVoice = (buckets: string[]) => !state.verdict || buckets.includes(state.verdict);
  return (
    <>
      <Frame id="chart-verdicts" title="Verdicts per round" label="Stacked bars of verdicts by consensus round; a bar keeps the voices of its verdict" height="h-80" boxRef={box}
        controls={<Select id="verdict" label="Verdict" value={state.verdict} options={[['', 'all'], ...BUCKETS]} onChange={(v) => update({ verdict: v })} />}>
        <ul className="sr-only">{rounds.map((r) => <li key={r.n}>Round {r.n} ({r.date}): {BUCKETS.map((b) => `${r.tally[b]} ${b}`).join(', ')}</li>)}</ul>
      </Frame>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card title="Every decision" subtitle="Open a record to read it here; its own page has the same, linked.">
          <div className="mb-4 flex justify-end">
            <Select id="adr-status" label="Status" value={state.status} options={[['', 'all'], ...statuses]} onChange={(v) => update({ status: v })} />
          </div>
          <div id="adr-list">
            {adrs.map((a) => (
              <div key={a.id} hidden={Boolean(state.status) && a.status !== state.status} data-status={a.status}>
                <Item id={`adr-${a.id}`} open={state.adr === a.id} onToggle={() => update({ adr: state.adr === a.id ? '' : a.id })}
                  head={<>ADR {a.id}: <span className="text-gray-900 dark:text-white">{a.title}</span></>}>
                  <p className="mb-2 text-sm text-gray-500 dark:text-gray-400">Status: <Badge tone={a.status === 'accepted' ? 'green' : 'yellow'}>{a.status}</Badge></p>
                  <p className="mb-2 text-sm text-gray-500 dark:text-gray-400">Reviewed in {rounds.length ? rounds.map((r, i) => <span key={r.n}>{i ? ', ' : ''}<a className={LINK} href={`?round=${r.n}`} onClick={(e) => { e.preventDefault(); update({ round: r.n }); document.getElementById(`round-${r.n}`)!.scrollIntoView({ block: 'start' }); }}>round {r.n}</a></span>) : 'no round yet'}.</p>
                  <a className={LINK} href={a.href} data-entity={`adr:${a.id}`}>The record&apos;s page</a>
                </Item>
              </div>
            ))}
          </div>
        </Card>
        <Card title="Every consensus round" subtitle="Each voice with its verdicts; the verdict filter keeps the voices that gave it.">
          {rounds.length ? null : <p className="text-sm text-gray-500 dark:text-gray-400">No consensus round is published yet.</p>}
          {rounds.map((r) => {
            const shown = r.voices.filter((v) => keepVoice(v.buckets)).length;
            return (
              <Item key={r.n} id={`round-${r.n}`} open={state.round === r.n} onToggle={() => update({ round: state.round === r.n ? '' : r.n })}
                head={<>Round {r.n} ({r.date}): <span className="text-gray-900 dark:text-white">{r.resolutions} resolutions</span></>}>
                <div className="mb-3 flex flex-wrap gap-y-2">
                  {BUCKETS.map((b) => (
                    <button key={b} type="button" data-bucket={b} aria-pressed={state.verdict === b} onClick={() => update({ verdict: state.verdict === b ? '' : b })}>
                      <Badge tone={state.verdict === b ? 'primary' : 'gray'}>{r.tally[b]} {b}</Badge>
                    </button>
                  ))}
                </div>
                <p className="mb-2 text-sm text-gray-500 dark:text-gray-400" data-voice-count={r.n}>{shown} of {r.voices.length} voices</p>
                <div className="overflow-x-auto rounded-lg">
                  <table className="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-600" data-voices={r.n}>
                    <thead className="bg-gray-50 dark:bg-gray-700">
                      <tr>{['Voice', 'Verdicts', 'Read as'].map((h) => <th key={h} scope="col" className="p-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">{h}</th>)}</tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 bg-white dark:divide-gray-700 dark:bg-gray-800">
                      {r.voices.map((v, i) => (
                        <tr key={i} hidden={!keepVoice(v.buckets)} data-buckets={v.buckets.join(' ')}>
                          <td className="min-w-[10rem] p-3 text-gray-900 dark:text-white">{v.kind}</td>
                          <td className="min-w-[12rem] p-3 text-gray-500 dark:text-gray-400">{v.verdicts}</td>
                          <td className="p-3">{v.buckets.map((b) => <Badge key={b}>{b}</Badge>)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <a className={`${LINK} mt-3 inline-block text-sm`} href={r.href} data-entity={`round:${r.n}`}>The round&apos;s page</a>
              </Item>
            );
          })}
        </Card>
      </div>
    </>
  );
}
