'use client';
// The Decisions explorer: the verdicts per round (a stacked bar chart), every ADR and every
// consensus round readable inline in Flowbite accordions, and the filters that tie them
// together. A bar, the verdict select or ?verdict= keeps the voices of one verdict; ?status=
// keeps the ADRs of one status; ?adr= and ?round= open (and scroll to) one record, so every
// view is a link. Every record and voice is in the static markup.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccordionItem } from '../../ui/Accordion.client';
import { Card } from '../../ui/Card';
import { Table, Td, Tr } from '../../ui/Table';
import { Badge } from '../../ui/Tone';
import { Select } from '../../viz/Controls';
import { Frame } from '../../viz/Frame.client';
import { getState, setState } from '../../viz/url-state.client';
import { useEChart } from '../../viz/use-echart.client';
import { BUCKETS, verdictsOption, type RoundView } from './model';
import { A } from '../../ui/Link';

type Adr = { id: string; title: string; status: string; href: string };
const DEFAULTS = { verdict: '', status: '', adr: '', round: '' };
type State = typeof DEFAULTS;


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
        <Card title="Every decision" subtitle="A title leads to the record's own page; the arrow beside it opens the record here.">
          <div className="mb-4 flex justify-end">
            <Select id="adr-status" label="Status" value={state.status} options={[['', 'all'], ...statuses]} onChange={(v) => update({ status: v })} />
          </div>
          <div id="adr-list">
            {adrs.map((a) => (
              <div key={a.id} hidden={Boolean(state.status) && a.status !== state.status} data-status={a.status}>
                <AccordionItem id={`adr-${a.id}`} open={state.adr === a.id} onToggle={() => update({ adr: state.adr === a.id ? '' : a.id })}
                  link={{ href: a.href, entity: `adr:${a.id}`, label: `ADR ${a.id}` }} head={`ADR ${a.id}: ${a.title}`}>
                  <p className="mb-2 text-sm text-gray-500 dark:text-gray-400">Status: <Badge tone={a.status === 'accepted' ? 'green' : 'yellow'}>{a.status}</Badge></p>
                  <p className="mb-2 text-sm text-gray-500 dark:text-gray-400">Rounds held: {rounds.length ? rounds.map((r, i) => <span key={r.n}>{i ? ', ' : ''}<A href={`?round=${r.n}`} onClick={(e) => { e.preventDefault(); update({ round: r.n }); document.getElementById(`round-${r.n}`)!.scrollIntoView({ block: 'start' }); }}>round {r.n}</A></span>) : 'none yet'}. The data does not record which of them reviewed this decision.</p>
                  <A href={a.href} data-entity={`adr:${a.id}`}>The record&apos;s page</A>
                </AccordionItem>
              </div>
            ))}
          </div>
        </Card>
        <Card title="Every consensus round" subtitle="Each voice with its verdicts; the verdict filter keeps the voices that gave it.">
          {rounds.length ? null : <p className="text-sm text-gray-500 dark:text-gray-400">No consensus round is published yet.</p>}
          {rounds.map((r) => {
            const shown = r.voices.filter((v) => keepVoice(v.buckets)).length;
            return (
              <AccordionItem key={r.n} id={`round-${r.n}`} open={state.round === r.n} onToggle={() => update({ round: state.round === r.n ? '' : r.n })}
                head={<>Round {r.n} ({r.date}): <span className="text-gray-900 dark:text-white">{r.resolutions} resolutions</span></>}>
                <div className="mb-3 flex flex-wrap gap-y-2">
                  {BUCKETS.map((b) => (
                    <button key={b} type="button" data-bucket={b} aria-pressed={state.verdict === b} onClick={() => update({ verdict: state.verdict === b ? '' : b })}>
                      <Badge tone={state.verdict === b ? 'primary' : 'gray'}>{r.tally[b]} {b}</Badge>
                    </button>
                  ))}
                </div>
                <p className="mb-2 text-sm text-gray-500 dark:text-gray-400" data-voice-count={r.n}>{shown} of {r.voices.length} voices</p>
                <Table data-voices={r.n} head={['Voice', 'Verdicts', 'Read as']}>
                  {r.voices.map((v, i) => (
                    <Tr key={i} hidden={!keepVoice(v.buckets)} data-buckets={v.buckets.join(' ')}>
                      <Td wide>{v.kind}</Td>
                      <Td wide muted>{v.verdicts}</Td>
                      <Td>{v.buckets.map((b) => <Badge key={b}>{b}</Badge>)}</Td>
                    </Tr>
                  ))}
                </Table>
                <A className="mt-3 inline-block text-sm" href={r.href} data-entity={`round:${r.n}`}>The round&apos;s page</A>
              </AccordionItem>
            );
          })}
        </Card>
      </div>
    </>
  );
}
