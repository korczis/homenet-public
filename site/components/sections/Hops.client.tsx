'use client';
// A hop chart: round-trip time per hop, one line per path; a hop with a page opens it. The static
// ordered lists inside the box carry every hop and its time.
import { useRef } from 'react';
import { Frame } from '../viz/Frame.client';
import { useEChart } from '../viz/use-echart.client';
import { hopsOption, type HopsProps } from './charts';

export function Hops({ id, title, label, series }: HopsProps & { id: string; title: string; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEChart(box, (t) => hopsOption({ series }, t), [series]);
  return (
    <Frame id={id} title={title} label={label} height="h-80" boxRef={box}
      boxProps={{ 'data-component': 'hops', 'data-props': JSON.stringify({ series }) }}>
      <figure className="contents">
        {series.map((sr) => (
          <ol key={sr.name} className="sr-only" aria-label={sr.name}>
            {sr.hops.map((h, i) => (
              <li key={i}>{h.href ? <a href={h.href}>{h.name}</a> : h.name}: {h.rtt_ms === null ? 'no answer' : `${h.rtt_ms} ms`}</li>
            ))}
          </ol>
        ))}
      </figure>
    </Frame>
  );
}
