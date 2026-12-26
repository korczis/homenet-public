'use client';
// Horizontal bars, each a link to its entity: one bar per item, one series per measure. The
// static list inside the box carries every value.
import { useRef } from 'react';
import { Frame } from '../viz/Frame.client';
import { useEChart } from '../viz/use-echart.client';
import { barsOption, type BarsProps } from './charts';

export function Bars({ id, title, label, height = 'h-96', items, series, unit }: BarsProps & { id: string; title: string; label: string; height?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const props = { items, series, unit };
  useEChart(box, (t) => barsOption(props, t), [items, series, unit]);
  return (
    <Frame id={id} title={title} label={label} height={height} boxRef={box}
      boxProps={{ 'data-component': 'bars', 'data-props': JSON.stringify(props) }}>
      <figure className="contents">
        <ul className="sr-only">
          {items.map((it) => (
            <li key={it.name}><a href={it.href}>{it.name}</a>: {series.map((s, i) => `${s} ${it.values[i] === null ? 'none' : it.values[i]}`).join(', ')}</li>
          ))}
        </ul>
      </figure>
    </Frame>
  );
}
