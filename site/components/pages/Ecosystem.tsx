// Ecosystem (ecosystem.html): homenet among the owner's related public projects, as the scan of
// the workspace found them (scripts/ecosystem.mjs, rule project.ecosystem-derived): the relation
// graph with its relation filter, the languages, one card per repository and every relation with
// its evidence. A private repository is only ever counted.
import { ecosystemGraph } from '../../src/lib/model.mjs';
import { linkTo } from '../../src/lib/routes.mjs';
import { entityFile } from '../../src/lib/links.mjs';
import { plural } from '../../src/lib/site.mjs';
import type { Site } from '../../src/data';
import { Sections } from '../sections/Sections';
import { Card, Grid, P } from '../ui/Card';
import { Bi, BiInline, bit } from '../ui/Bi';
import { Stat } from '../ui/Stat';
import { Badge } from '../ui/Tone';
import { EcoGraph } from './ecosystem/EcoGraph.client';
import { Languages } from './ecosystem/Languages.client';
import { A } from '../ui/Link';

type Repo = { name: string; description?: string; language?: string; supervised: boolean; local?: boolean; host: string; url: string; pages?: string };
type Edge = { from: string; to: string; kind: string; why?: string; derived?: boolean };

// What each kind of relation means and where its evidence comes from.
export const KIND_TEXT: Record<string, string> = {
  'supervised by': 'the repository tracks .ai/manifest.yaml: Majordomus owns its rules, gates and task lifecycle',
  uses: 'a dependency manifest of the repository (package.json, Cargo.toml, mix.exs, .gitmodules and the like) names the other one',
  'links to': 'a tracked file of the repository names the other one\'s public address',
};

export const cardId = (name: string) => `repo-${name.replace(/[^A-Za-z0-9-]/g, '-')}`;

export function Ecosystem({ site }: { site: Site }) {
  const { eco, index } = site;
  const g = ecosystemGraph(eco, eco.center) as { nodes: (Repo & { degree: number; center: boolean })[]; edges: Edge[]; kinds: { key: string; value: number }[] };
  const scan = eco.scan as { at: string; public: number; private: number };
  const repos = eco.repos as Repo[];
  const file = (name: string) => entityFile(index, 'repo', name) as string;
  const nodes = g.nodes.map((n) => ({ name: n.name, degree: n.degree, center: n.center, supervised: n.supervised, file: file(n.name) }));
  const kinds = g.kinds.map((k) => ({ key: k.key, value: k.value, text: KIND_TEXT[k.key] || 'reviewed by a person in public/relations.json' }));
  const rows = g.edges.map((e) => [
    linkTo(index, 'repo', e.from), e.kind, linkTo(index, 'repo', e.to),
    e.derived ? { badge: 'derived', tone: 'primary' } : { badge: 'reviewed', tone: 'green' }, e.why || '',
  ]);
  return (
    <>
      <Grid cols="sm:grid-cols-2 xl:grid-cols-4">
        <Stat value={scan.public} label={bit('veřejných repozitářů ve workspace', 'public repositories in the workspace')} note={<Bi cs={`skenováno ${scan.at}`} en={`scanned ${scan.at}`} />} />
        <Stat value={scan.private} label={bit('soukromých projektů, nikdy nejmenovaných', 'private projects, never named')} note={<Bi cs="počítané, neukázané" en="counted, not shown" />} />
        <Stat value={g.edges.length} label={bit('relací', 'relations')} note={<Bi cs={`${g.edges.filter((e) => e.derived).length} odvozených z repozitářů samotných`} en={`${g.edges.filter((e) => e.derived).length} derived from the repositories themselves`} />} />
        <Stat value={eco.totals.public_active} label={bit('veřejných, aktivních repozitářů vlastníka', 'public, active repositories of the owner')} note={<Bi cs={`${eco.totals.github} na GitHubu, ${eco.totals.gitlab} na GitLabu`} en={`${eco.totals.github} on GitHub, ${eco.totals.gitlab} on GitLab`} />} />
      </Grid>
      <Card title="Where homenet sits">
        <P><Bi
          cs={<>Vlastník drží každý projekt v jedné složce workspace. {scan.at} našel sken té složky {plural(scan.public, 'public repository', 'public repositories')} vlastníka a {plural(scan.private, 'private project')}, které se počítají a nikdy nejmenují. Repozitář se počítá za veřejný jen tehdy, když anonymní <code>git ls-remote</code> uspěje a veřejný výpis GitHubu nebo GitLabu ho také jmenuje. Složky worktree a klientská práce se přeskakují bez nahlédnutí dovnitř.</>}
          en={<>The owner keeps every project in one workspace folder. On {scan.at} a scan of that folder found {plural(scan.public, 'public repository', 'public repositories')} of the owner, and {plural(scan.private, 'private project')}, which are counted and never named. A repository counts as public only when an anonymous <code>git ls-remote</code> of it succeeds and the GitHub or GitLab public listing names it too. Worktree folders and client work are skipped without looking inside.</>}
        /></P>
        <P><Bi
          cs={<>Každá relace plyne z důkazu v repozitářích samotných, nebo z posouzení člověkem v <code>public/relations.json</code>:</>}
          en={<>Each relation comes from evidence in the repositories themselves, or from a person&apos;s review in <code>public/relations.json</code>:</>}
        /></P>
        {/* The relation kind and its definition come from the data (KIND_TEXT / relations.json),
            English on purpose; set the list aside so the page is judged on its bilingual prose. */}
        <ul className="mb-4 ml-5 list-disc space-y-1 text-gray-500 dark:text-gray-400" id="relation-kinds">
          {kinds.map((k) => <li key={k.key}><span data-lang-aside><b className="text-gray-900 dark:text-white">{k.key}</b> ({k.value}): {k.text}.</span></li>)}
        </ul>
        <P><Bi
          cs={<>V grafu sedí homenet uprostřed a každý repozitář na prstenci podle vzdálenosti od něj. Odškrtni druh relace, ať ho skryješ; klikni na repozitář a najdi jeho kartu níže; každá karta vede na vlastní stránku repozitáře, která vypisuje jeho relace oběma směry.</>}
          en={<>In the graph, homenet sits in the middle and every repository on a ring by its distance from it. Untick a kind of relation to hide it; click a repository to find its card below; each card leads to the repository&apos;s own page, which lists its relations both ways.</>}
        /></P>
      </Card>
      <EcoGraph center={eco.center} nodes={nodes} edges={g.edges.map(({ from, to, kind }) => ({ from, to, kind }))}
        kinds={kinds.map(({ key, value }) => ({ key, value }))} label={`Graph of ${repos.length} related repositories around ${eco.center}`} />
      <Languages items={eco.totals.languages} />
      <Grid cols="md:grid-cols-2 xl:grid-cols-3">
        {repos.map((r) => (
          <Card key={r.name} title={<A href={file(r.name)} entity={`repo:${r.name}`}>{r.name}</A>} id={cardId(r.name)} className="transition-shadow">
            {/* The repository's own description is imported English data; set it aside. */}
            <p className="mb-3 text-sm text-gray-500 dark:text-gray-400"><span data-lang-aside>{r.description || 'No description.'}</span></p>
            <div className="mb-3">
              {r.language ? <Badge tone="primary">{r.language}</Badge> : null}
              {r.supervised ? <Badge tone="green">Majordomus</Badge> : null}
              {r.local ? <Badge tone="yellow"><BiInline cs="ve workspace" en="in the workspace" muted={false} /></Badge> : null}
              <Badge>{r.host}</Badge>
            </div>
            <div className="flex flex-wrap gap-3 text-sm">
              <A href={file(r.name)} entity={`repo:${r.name}`}><BiInline cs="detaily" en="details" /></A>
              <A href={r.url}><BiInline cs="zdroj" en="source" /></A>
              {r.pages ? <A href={r.pages}><BiInline cs="web" en="site" /></A> : null}
            </div>
          </Card>
        ))}
      </Grid>
      <Sections specs={[{
        component: 'table', id: 'relation-table', title: 'Every relation, with its evidence',
        headers: ['From', 'Relation', 'To', 'Source', 'Evidence'], rows, empty: 'No relation.',
      }]} />
    </>
  );
}
