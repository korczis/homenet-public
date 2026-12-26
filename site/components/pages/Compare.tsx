// How it compares (compare.html): the positioning statement, the numbers of the round, the market
// tool by tool with its category filter (compare/Market.client.tsx), what is distinctive, what
// homenet does not claim, and the resolutions of the consensus round. One column on a phone.
import { positioning } from '../../src/lib/model.mjs';
import { linkTo } from '../../src/lib/routes.mjs';
import type { Site } from '../../src/data';
import { Sections } from '../sections/Sections';
import { Card, Grid, P } from '../ui/Card';
import { Bi } from '../ui/Bi';
import { Badge, Note, type ToneName } from '../ui/Tone';
import { Market } from './compare/Market.client';

const STATUS_TONE: Record<string, ToneName> = { done: 'green', proven: 'yellow', partly: 'yellow', kept: 'primary', open: 'gray' };
const voices = (vs: string[]) => vs.map((v) => ({ badge: v.split(' (')[0], tone: 'primary' }));

function Item({ title, text, voices: vs }: { title?: string; text: string; voices: string[] }) {
  return (
    <li className="mb-3">
      {/* The reviewers' points are their verbatim English words (positioning data); set aside. */}
      <p className="text-gray-900 dark:text-white"><span data-lang-aside>{title ? <><b>{title}.</b>{' '}</> : null}{text}</span></p>
      <div className="mt-1 flex flex-wrap gap-y-1">{vs.map((v) => <Badge key={v} tone="primary">{v.split(' (')[0]}</Badge>)}</div>
    </li>
  );
}

export function Compare({ site }: { site: Site }) {
  const c = positioning(site.data);
  if (!c.statement) return <Note tone="yellow">No positioning is published yet: the export has no positioning section.</Note>;
  type M = { tool: string; category: string; better: string; voices: string[] };
  type R = { id: string; point: string; voices: string; status: string; resolution: string };
  const market = c.market as M[];
  const categories = (c.categories as { key: string; value: number }[])
    .map((k) => ({ ...k, tools: market.filter((m) => m.category === k.key).map((m) => m.tool) }));
  const done = (c.statuses as { key: string; value: number }[]).find((x) => x.key === 'done')?.value || 0;
  return (
    <>
      <Card title="V jednom odstavci / In one paragraph" id="positioning-statement">
        {/* The positioning statement is generated review data (English on purpose); set it aside. */}
        <P><span data-lang-aside>{c.statement}</span></P>
        <P><Bi
          cs={<>Tato stránka je konsenzuální kolo {c.round}: dvě nezávislé revize veřejného exportu jazykovými modely (hlasy jsou jmenovány na každém řádku) a k tomu peer session, které provozují služby na týchž strojích. homenet si ponechává to, o čem obě revize řekly, že to nedělá, slovy samotných recenzentů. Sloupec grafu, nebo výběr kategorie, filtruje tržní tabulku; adresa uchová volbu.</>}
          en={<>This page is consensus round {c.round}: two independent language-model reviews of the public export (the voices are named on every row), plus the peer sessions that run services on the same machines. homenet keeps what both reviews said it does not do, in the reviewers&apos; own terms. A bar of the chart, or the category select, filters the market table; the address keeps the choice.</>}
        /></P>
      </Card>
      <Sections specs={[{ component: 'stats', items: [
        { value: market.length, label: `tools in ${categories.length} categories` },
        { value: c.advantages.length, label: 'distinctive points' },
        { value: c.notClaims.length, label: 'claims not made' },
        { value: `${done} of ${c.resolutions.length}`, label: 'resolutions done' },
      ] }]} />
      <Market categories={categories} table={{
        id: 'market-table', title: 'Trh, nástroj po nástroji / The market, tool by tool', subtitle: { cs: 'V čem je každý nástroj lepší než homenet a který recenzent to zmínil.', en: 'What each tool does better than homenet, and which reviewer raised it.' },
        headers: ['Tool', 'Category', 'What it does better than homenet', 'Raised by'], empty: 'None.',
        rows: market.map((m) => [linkTo(site.index, 'tool', m.tool), m.category, m.better, voices(m.voices)]),
        rowAttrs: market.map((m) => ({ 'data-category': m.category })),
      }} />
      <Grid cols="xl:grid-cols-2">
        <Card title="Co je výrazné / What is distinctive" subtitle={<Bi cs="Body, které vyslovili oba recenzenti." en="Points both reviewers made." />}>
          <ul id="advantages">{(c.advantages as { title: string; text: string; voices: string[] }[]).map((a) => <Item key={a.title} {...a} />)}</ul>
        </Card>
        <Card title="Co si homenet nenárokuje / What homenet does not claim" subtitle={<Bi cs="Nároky, které by neobstály při zkoumání." en="Claims that would not survive scrutiny." />}>
          <ul id="not-claims">{(c.notClaims as { text: string; voices: string[] }[]).map((n) => <Item key={n.text} text={n.text} voices={n.voices} />)}</ul>
        </Card>
      </Grid>
      <Sections specs={[{ component: 'table', id: 'resolutions-table', title: `Round ${c.round}: what was agreed and done`, subtitle: (c.statuses as { key: string; value: number }[]).map((x) => `${x.value} ${x.key}`).join(', '), headers: ['#', 'Point', 'Raised by', 'Status', 'Resolution'], empty: 'None.', rows: (c.resolutions as R[]).map((r) => [{ code: r.id }, r.point, r.voices, { badge: r.status, tone: STATUS_TONE[r.status] || 'gray' }, r.resolution]) }]} />
    </>
  );
}
