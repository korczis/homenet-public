'use client';
// The ego graph of an entity page: the node in the middle, its neighbours on a ring, every node
// a link to its page. The static list inside the box carries every neighbour without JavaScript.
import { useRef } from 'react';
import { Frame } from '../viz/Frame.client';
import { useEChart } from '../viz/use-echart.client';
import { egoOption, type EgoProps } from './charts';

export function Ego({ title, label, nodes, edges }: EgoProps & { title: string; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const props = { nodes, edges };
  useEChart(box, (t) => egoOption(props, t), [nodes, edges]);
  return (
    <Frame id="ego" title={title} label={label} height="h-[24rem]" boxRef={box}
      boxProps={{ 'data-component': 'ego', 'data-props': JSON.stringify(props) }}>
      <ul className="sr-only">{nodes.map((n) => <li key={n.id}><a href={n.href}>{n.id}</a></li>)}</ul>
    </Frame>
  );
}
