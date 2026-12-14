'use client';
// The landing page's network preview: every machine and link drawn by Cytoscape through the
// shared graph layer, in a layout the reader picks (kept in the address as ?preview=). Tapping a
// node opens the Network page focused on it (the Network page's ?node=<name>).
import { useEffect, useRef, useState } from 'react';
import { pageHref } from '../../../src/lib/links.mjs';
import { Select } from '../../viz/Controls';
import { Frame } from '../../viz/Frame.client';
import { layoutFor } from '../../viz/graph';
import { getState, setState } from '../../viz/url-state.client';
import { useGraph } from '../../viz/use-graph.client';

const LAYOUTS: [string, string][] = [['breadthfirst', 'Tree'], ['concentric', 'Rings'], ['cose', 'Physics']];
const DEFAULTS = { preview: 'breadthfirst' };

export const focus = (name: string) => pageHref('network', { node: name });

export function Preview({ elements, label, nodes }: { elements: object[]; label: string; nodes: string[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [state, set] = useState(DEFAULTS);
  const cy = useGraph(box, elements as never, layoutFor(DEFAULTS.preview, 'internet') as never);
  useEffect(() => set(getState(DEFAULTS)), []);
  useEffect(() => {
    if (!cy) return;
    cy.on('tap', 'node', (e) => { location.href = focus(e.target.id()); });
  }, [cy]);
  useEffect(() => {
    if (cy) cy.layout(layoutFor(state.preview, 'internet') as never).run();
  }, [cy, state.preview]);
  const update = (preview: string) => { set({ preview }); setState({ preview }, DEFAULTS); };
  return (
    <Frame id="preview" title="The network, live" label={label} height="h-[26rem]" boxRef={box}
      controls={<>
        <Select id="preview-layout" label="Layout" options={LAYOUTS} value={state.preview} onChange={update} />
        <a href={pageHref('network')} data-preview-open className="text-sm font-medium text-primary-700 hover:underline dark:text-primary-500">Open the Network page</a>
      </>}>
      <ul className="sr-only">{nodes.map((n) => <li key={n}><a href={focus(n)}>{n}</a></li>)}</ul>
    </Frame>
  );
}
