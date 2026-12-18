// Decisions (decisions.html): how decisions are made, the review loop, the explorer of every ADR
// and consensus round with the verdicts per round (decisions/Explorer.client.tsx), and the same
// records as Markdown rendered at build time.
import { marked } from 'marked';
import { decisionsMarkdown } from '../../src/lib/model.mjs';
import { reviewLoop } from '../../src/lib/diagrams.mjs';
import { linkTo } from '../../src/lib/routes.mjs';
import type { Site } from '../../src/data';
import { Card, P } from '../ui/Card';
import { Mermaid } from '../viz/Mermaid.client';
import { Explorer } from './decisions/Explorer.client';
import { roundView, unlink } from './decisions/model';

type Adr = { id: string; title: string; status: string };
type Round = { date: string; resolutions: number; voices: { kind: string; verdicts: string }[] };

export function Decisions({ site }: { site: Site }) {
  const { data, index } = site;
  const href = (kind: string, id: string) => (linkTo(index, kind, id) as { link: string }).link;
  const adrs = (data.adrs as Adr[]).map((a) => ({ ...a, href: href('adr', a.id) }));
  const rounds = ((data.consensus || []) as Round[]).map((r, i) => roundView(r, String(i + 1), href('round', String(i + 1))));
  const statuses = [...new Set(adrs.map((a) => a.status))].sort();
  return (
    <>
      <Card title="How decisions are made">
        <P>Nothing changes on the network without a written decision. Each decision (an ADR, architecture decision record) is approved by a consensus round or ordered by the owner. In a round, independent language models and the other sessions that run services on the same machines review the proposal, and their verdicts become numbered resolutions that bind the implementation.</P>
        <P>The chart counts the verdicts of every round. A bar, or the verdict select, keeps the voices that gave that verdict; open a decision or a round to read it here. The address keeps what is open and filtered, so a view is a link.</P>
      </Card>
      <Card title="The review loop"><Mermaid source={reviewLoop()} label="Diagram of the review loop" /></Card>
      <Explorer adrs={adrs} rounds={rounds} statuses={statuses} />
      <Card title="Decisions and rounds, as Markdown" subtitle="The summary the README carries, rendered from the same data.">
        <div id="decisions-md" className="prose-homenet" data-markdown dangerouslySetInnerHTML={{ __html: marked.parse(unlink(decisionsMarkdown(data) as string), { async: false }) }} />
      </Card>
    </>
  );
}
