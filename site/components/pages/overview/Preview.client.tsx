'use client';
// The landing page's network preview: every machine and link, drawn by the viz layer's one graph
// component from a GraphSpec the page builds from the public data (src/lib/graph-spec.mjs, laid
// out at build time by src/lib/graph-layout.mjs). The reader picks the arrangement (kept in the
// address as ?preview=); a node opens the Network page focused on it (?node=<name>).
import { pageHref } from '../../../src/lib/links.mjs';
import { Graph, type GraphSpec } from '../../viz/Graph.client';
import { A } from '../../ui/Link';

const LAYOUTS: [string, string][] = [['tree', 'Tree'], ['rings', 'Rings']];

export function Preview({ spec, label }: { spec: GraphSpec; label: string }) {
  return (
    <Graph id="preview" title="The network, live" label={label} spec={spec} layouts={LAYOUTS} height="h-[26rem] sm:h-[34rem]"
      controls={<A href={pageHref('network')} data-preview-open className="text-sm">Open the Network page</A>} />
  );
}
