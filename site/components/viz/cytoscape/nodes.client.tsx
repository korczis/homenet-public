// The nodes of a graph as elements over the drawing: a card, or a round icon with its name. They
// are links and buttons, not shapes on the canvas, so a new tab, the keyboard, a screen reader and
// the browser's own text all work on them. A node's marks style it here.
import { Fragment, type CSSProperties, type MouseEvent } from 'react';
import { partsOf } from '../../../src/lib/graph-preset.mjs';
import { Icon, type IconName } from '../../ui/Icon';
import type { Arrangement, GraphNode } from '../Graph.client';
import type { Theme } from '../layer.client';

export type NodeData = GraphNode & { colour: string; marks: string[]; look: CSSProperties; click?: (id: string) => void };
type NodeProps = { data: NodeData; shape: Arrangement['shape']; width: number };

// How a node's marks look: a halo for a single point of failure or a lost machine, a ring for a
// lit route, a broken part or the chosen node, a dashed border for a stopped machine, and
// transparency for what fades.
export function nodeLook(marks: string[], t: Theme): CSSProperties {
  const red = t.palette[7];
  const has = (...m: string[]) => m.some((x) => marks.includes(x));
  const rings = [
    has('broken') ? `0 0 0 4px ${red}` : '', has('route', 'hit') ? `0 0 0 3px ${red}` : '',
    has('selected') ? `0 0 0 3px ${t.ink}` : '', has('lost', 'choke') ? `0 0 0 9px ${t.palette[3]}8c` : '',
  ].filter(Boolean);
  const opacity = has('faded', 'off-route') ? 0.18 : has('silent') ? 0.25 : has('dim') ? 0.3 : has('stopped', 'aside') ? 0.55 : undefined;
  return {
    boxShadow: rings.join(', ') || undefined, opacity,
    ...(has('stopped') ? { borderStyle: 'dashed', borderColor: red, borderWidth: 2 } : {}),
  };
}

// A plain click goes to the view when it listens; any other click (a new tab, a middle click)
// and a view that does not listen leave it to the link.
function onClick(data: NodeData) {
  return (e: MouseEvent) => {
    if (!data.click || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    data.click(data.id);
  };
}

// A node with a page is a link to it; one without is a button, so the keyboard reaches both.
const boxOf = (data: NodeData) => (data.href ? 'a' : 'button') as 'a';

function Card({ data }: NodeProps) {
  const Box = boxOf(data);
  return (
    <Box href={data.href} draggable={false} onClick={onClick(data)} data-graph-node={data.id} data-marks={data.marks.join(' ')} data-badges={data.badges.join(' ')}
      title={`${data.whole ?? data.label}: ${data.sub}`} style={data.look}
      className="flex h-full w-full cursor-pointer items-center gap-2.5 rounded-lg border border-gray-200 bg-white px-3 shadow-sm transition-colors hover:border-primary-600 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 dark:border-gray-600 dark:bg-gray-800 dark:hover:border-primary-400 dark:hover:bg-gray-700">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: `${data.colour}26`, color: data.colour }}>
        <Icon name={data.icon as IconName} className="h-5 w-5" />
      </span>
      <span className="min-w-0 text-start leading-tight">
        <span className="block truncate text-sm font-semibold text-gray-900 dark:text-white" data-graph-label>{data.label}</span>
        <span className="block truncate text-xs text-gray-500 dark:text-gray-400" data-graph-sub>{data.sub}</span>
      </span>
      {data.badges.includes('tailnet') ? <span className="ms-auto h-2.5 w-2.5 shrink-0 rounded-full bg-green-500" title="v tailnetu / on the tailnet" /> : null}
    </Box>
  );
}

// A round icon with its name under it. On a phone the name takes the lines it needs, over the
// links that pass behind it, broken only where partsOf() allows. What fades is the icon and the name, never the ground under them, so
// no line shows through.
const NAME: Record<string, string> = {
  compact: 'text-sm leading-4',
  phone: 'rounded bg-white text-center text-[13px] leading-4 dark:bg-gray-800',
};
function Compact({ data, shape, width }: NodeProps) {
  const { opacity, ...ring } = data.look;
  const Box = boxOf(data);
  return (
    <Box href={data.href} draggable={false} onClick={onClick(data)} data-graph-node={data.id} data-marks={data.marks.join(' ')} data-badges={data.badges.join(' ')}
      title={`${data.whole ?? data.label}: ${data.sub}`}
      className="group flex h-full w-full cursor-pointer flex-col items-center justify-start gap-1 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600">
      <span className="rounded-full bg-white dark:bg-gray-800">
        <span className="relative flex h-9 w-9 items-center justify-center rounded-full border-2 bg-white shadow-sm group-hover:scale-110 dark:bg-gray-800"
          style={{ borderColor: data.colour, color: data.colour, opacity, ...ring }}>
          <Icon name={data.icon as IconName} className="h-5 w-5" />
          {data.badges.includes('tailnet') ? <span className="absolute -end-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-green-500 dark:border-gray-800" title="v tailnetu / on the tailnet" /> : null}
        </span>
      </span>
      <span className={`max-w-full font-medium text-gray-900 dark:text-white ${NAME[shape]}`}>
        <span className={`block ${shape === 'compact' ? 'truncate' : ''}`} style={{ opacity }} data-graph-label>
          {shape === 'compact' ? data.label : partsOf(data.label, width).map((part: string, i: number) => <Fragment key={i}>{part}<wbr /></Fragment>)}
        </span>
      </span>
    </Box>
  );
}

export const NodeBox = (props: NodeProps) => (props.shape === 'card' ? <Card {...props} /> : <Compact {...props} />);
