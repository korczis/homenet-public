// Decisions (decisions.html): how decisions are made, the review loop, the explorer of every ADR
// and consensus round with the verdicts per round (decisions/Explorer.client.tsx), and the same
// records as Markdown rendered at build time.
import { marked } from 'marked';
import { decisionsMarkdown } from '../../src/lib/model.mjs';
import { reviewLoop } from '../../src/lib/diagrams.mjs';
import { linkTo } from '../../src/lib/routes.mjs';
import type { Site } from '../../src/data';
import { Card, P } from '../ui/Card';
import { Bi } from '../ui/Bi';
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
        <P><Bi
          cs={<>Na síti se nic nemění bez písemného rozhodnutí. Každé rozhodnutí (ADR, architecture decision record) schvaluje konsenzuální kolo, nebo je nařídí vlastník. V kole nezávislé jazykové modely a ostatní session, které provozují služby na týchž strojích, posoudí návrh a jejich verdikty se stanou číslovanými rozhodnutími, která zavazují implementaci.</>}
          en={<>Nothing changes on the network without a written decision. Each decision (an ADR, architecture decision record) is approved by a consensus round or ordered by the owner. In a round, independent language models and the other sessions that run services on the same machines review the proposal, and their verdicts become numbered resolutions that bind the implementation.</>}
        /></P>
        <P><Bi
          cs={<>Graf počítá verdikty každého kola. Sloupec, nebo výběr verdiktu, ponechá hlasy, které daný verdikt vyslovily; otevři rozhodnutí nebo kolo a přečti si je zde. Adresa uchová, co je otevřené a filtrované, takže pohled je odkaz.</>}
          en={<>The chart counts the verdicts of every round. A bar, or the verdict select, keeps the voices that gave that verdict; open a decision or a round to read it here. The address keeps what is open and filtered, so a view is a link.</>}
        /></P>
      </Card>
      <Card title="The review loop"><Mermaid source={reviewLoop()} label="Diagram of the review loop" /></Card>
      <Explorer adrs={adrs} rounds={rounds} statuses={statuses} />
      <Card title="Decisions and rounds, as Markdown" subtitle={<Bi cs="Souhrn, který nese README, vykreslený z týchž dat." en="The summary the README carries, rendered from the same data." />}>
        {/* The rendered Markdown is the repository's own decision records, verbatim English data; set it
            aside so the bilingual gate judges the page on its chrome, like a repository README. */}
        <div id="decisions-md" className="prose-homenet" data-lang-aside data-markdown dangerouslySetInnerHTML={{ __html: marked.parse(unlink(decisionsMarkdown(data) as string), { async: false }) }} />
      </Card>
    </>
  );
}
