// Features (features.html): the feature existence matrix. Each feature of the registry
// (.ai/repo/features/, schema feature/v1) against the eight columns a capability must hold to
// exist: tested, documented, enforced, on the landing, deployed and checked, explained in the
// UI, interactive and served to programs. site/scripts/features.mjs judges every cell from the
// registry, the tests, the documents, the rules, the build and the tool and API registries, and
// writes features.json, which this page renders. Rule project.capability-exists-on-every-surface.
import { fileHref, pageHref } from '../../src/lib/links.mjs';
import { plural } from '../../src/lib/site.mjs';
import type { Site } from '../../src/data';
import { Sections, type Spec } from '../sections/Sections';
import type { Inline } from '../sections/Rich';
import { Card, Grid, P } from '../ui/Card';
import { Stat } from '../ui/Stat';
import { A } from '../ui/Link';

type Evidence = { text: string; page?: string; api?: string; href?: string };
type Cell = { state: 'ok' | 'gap' | 'na' | 'unjudged'; evidence: Evidence[]; looked?: string; reason?: string };
type Feature = { id: string; title: string; short: string; summary: string; page: string; cells: Record<string, Cell> };
export type Matrix = { columns: { key: string; title: string; built?: boolean }[]; features: Feature[] };

export const STATE: Record<Cell['state'], { badge: string; tone: string }> = {
  ok: { badge: 'yes', tone: 'green' },
  na: { badge: 'not applicable', tone: 'gray' },
  gap: { badge: 'gap', tone: 'red' },
  unjudged: { badge: 'not judged', tone: 'yellow' },
};

// An evidence item as inline content: a page of the site, a file of the API, a public file, or a
// plain name (a rule, a tool).
const evidence = (e: Evidence): Inline => (e.page ? { link: fileHref(e.page), text: e.text }
  : e.api ? { link: e.api, text: e.text } : e.href ? { link: e.href, text: e.text } : { code: e.text });

export function specs(m: Matrix): Spec[] {
  const feature = (f: Feature): Inline => ({ link: fileHref(f.page), text: f.short });
  const cells = m.features.flatMap((f) => m.columns.map((c) => ({ f, c, cell: f.cells[c.key] })));
  return [
    {
      component: 'table', id: 'feature-matrix', title: 'The matrix', search: true, sort: true,
      subtitle: 'One row per feature; a cell is yes, a gap, not applicable (with its reason below) or not judged (no build to read).',
      headers: ['Feature', ...m.columns.map((c) => c.title)],
      rows: m.features.map((f) => [feature(f), ...m.columns.map((c) => STATE[f.cells[c.key].state])]),
      rowAttrs: m.features.map((f) => ({ 'data-feature': f.id })),
      empty: 'No feature is registered.',
    },
    {
      component: 'table', id: 'feature-reasons', title: 'Not applicable, and why', search: true,
      headers: ['Feature', 'Column', 'Reason'],
      rows: cells.filter((x) => x.cell.state === 'na').map((x) => [feature(x.f), x.c.title, String(x.cell.reason)]),
      empty: 'Every column applies to every feature.',
    },
    {
      component: 'table', id: 'feature-gaps', title: 'Gaps, and what was looked for', search: true,
      subtitle: 'A gap is listed in features-baseline.json until it is paid; the gate refuses a new one and lets the list only shrink.',
      headers: ['Feature', 'Column', 'Looked for'],
      rows: cells.filter((x) => x.cell.state === 'gap').map((x) => [feature(x.f), x.c.title, String(x.cell.looked)]),
      empty: 'No gap: every feature holds every column that applies.',
    },
    {
      component: 'table', id: 'feature-evidence', title: 'The evidence', search: true, sort: true,
      subtitle: 'What each yes was judged on: the test files, documents, rules, pages, views, tools and API files.',
      headers: ['Feature', 'Column', 'Evidence'],
      rows: cells.filter((x) => x.cell.state === 'ok').map((x) => [feature(x.f), x.c.title, x.cell.evidence.flatMap((e, i) => (i ? [', ', evidence(e)] : [evidence(e)]))]),
      empty: 'Nothing is judged yet.',
    },
  ];
}

export function Features({ site }: { site: Site }) {
  const m = site.features as Matrix;
  const all = m.features.flatMap((f) => Object.values(f.cells));
  const count = (s: Cell['state']) => all.filter((c) => c.state === s).length;
  return (
    <>
      <Grid cols="sm:grid-cols-2 xl:grid-cols-4">
        <Stat value={m.features.length} label="features" note="one record each in .ai/repo/features/" />
        <Stat value={count('ok')} label="cells that hold" />
        <Stat value={count('na')} label="not applicable" note="each with its written reason" />
        <Stat value={count('gap')} label="gaps" note="listed, and only allowed to shrink" />
      </Grid>
      <Card title="What a capability needs to exist">
        <P>The owner&apos;s rule: what is not tested, documented, enforced and visible does not exist. Each feature of homenet is one record that names what it is made of (its page, the words that name it, its tests, its interactive views, its tools and its API files), and {plural(m.columns.length, 'column')} are judged from those and from the build, never from a claim: a test file that names the feature, a document that explains it, a rule that enforces it, a link from the landing page, a page in the sitemap with the production check after every deploy, the page&apos;s own explanation, a client view the page mounts, and a tool for agents with an API file for programs.</P>
        <P>A column that does not apply carries its reason, shown below. The gate (<code>yarn features --check</code>, part of <code>yarn verify</code>) refuses a new gap; a known one stays listed until it is paid. Each feature&apos;s name opens the page where you use it; the <A href={pageHref('agents')}>agents&apos; page</A> and the <A href={pageHref('api')}>API</A> serve the same data to programs.</P>
      </Card>
      <Sections specs={specs(m)} />
    </>
  );
}
