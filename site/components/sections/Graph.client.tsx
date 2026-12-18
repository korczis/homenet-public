'use client';
// The relation graph of a whole kind (recipes, rules, terms): force-directed, draggable and
// zoomable, each node a link to its page. The static list inside the box carries every node and
// every edge without JavaScript.
import { useRef } from 'react';
import { Frame } from '../viz/Frame.client';
import { useEChart } from '../viz/use-echart.client';
import { graphOption, type GraphProps } from './charts';

export function Graph({ id, title, label, nodes, edges }: GraphProps & { id: string; title: string; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const props = { nodes, edges };
  useEChart(box, (t) => graphOption(props, t, box.current ? { width: box.current.clientWidth, height: box.current.clientHeight } : undefined), [nodes, edges]);
  const name = new Map(nodes.map((n) => [n.id, n]));
  return (
    <Frame id={id} title={title} label={label} height="h-[32rem]" boxRef={box}
      boxProps={{ 'data-component': 'graph', 'data-props': JSON.stringify(props) }}>
      <ul className="sr-only">
        {nodes.map((n) => <li key={n.id}><a href={n.href}>{n.name}</a></li>)}
        {edges.map((e, i) => <li key={`e${i}`}>{name.get(e.source)!.name} {e.kind} {name.get(e.target)!.name}</li>)}
      </ul>
    </Frame>
  );
}
