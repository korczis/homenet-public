// Docs (docs.html): the catalogue of the documents, entities of the kind `doc` (src/lib/routes.mjs,
// rendered by src/lib/docs.mjs, read by src/lib/docs-source.mjs), in one searchable table per
// section: the public repository's own documents and the guides of the site's code.
import { catalogue, KIND } from '../../../src/lib/routes.mjs';
import { fileHref, pageHref } from '../../../src/lib/links.mjs';
import { plural, REPO_URL } from '../../../src/lib/site.mjs';
import type { Site } from '../../../src/data';
import { Sections, type Spec } from '../../sections/Sections';
import { Card, Grid, P } from '../../ui/Card';
import { Stat } from '../../ui/Stat';
import { A } from '../../ui/Link';

export function Docs({ site }: { site: Site }) {
  const { docs, index } = site;
  type DocEntity = { kind: string; doc: { section: string } };
  const entries = [...index.values()].filter((e) => e.kind === 'doc') as DocEntity[];
  const sections = [...new Set(entries.map((e) => e.doc.section))];
  const diagrams = docs.reduce((n, d) => n + (d.segments as { mermaid?: string }[]).filter((x) => x.mermaid !== undefined).length, 0);
  const specs = sections.map((title, i) => ({
    ...catalogue(index, 'doc', (e: DocEntity) => e.doc.section === title), id: `docs-table-${i + 1}`, title,
  })) as Spec[];
  return (
    <>
      <Grid cols="sm:grid-cols-3">
        <Stat value={docs.length} label="documents" note="every Markdown file of the public repository" />
        <Stat value={sections.length} label="sections" />
        <Stat value={diagrams} label="diagrams" note="Mermaid, drawn in your browser" />
      </Grid>
      <Card title="What is here">
        <P>{plural(docs.length, 'document')} of the <A href={REPO_URL}>public repository</A>, each rendered as a page of this site when the site is built: the publishing contract, the licence, the guide of every folder and the conventions of the site&apos;s code. Only what the public repository already publishes is here. A link between documents stays on the site, a link to any other public file opens it on GitHub, and a link to a file that is not public is left as text.</P>
        <P>Every heading is an anchor, every page has its table of contents, and the search in the top bar finds words inside the documents. The repository&apos;s README is not repeated here: it is generated from the same data as the <A href={pageHref('overview')}>Overview</A>. Each document is an entity of the site like a machine or a rule: the <A href={fileHref(KIND.doc.index)}>catalogue of documents</A> lists them in one table, the <code>documents</code> tool answers with them, and the Query page holds them as a table.</P>
      </Card>
      <Sections specs={specs} />
    </>
  );
}
