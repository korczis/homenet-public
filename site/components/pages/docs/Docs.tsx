// Docs (docs.html): every document the public repository publishes, rendered as a page of this
// site (src/lib/docs.mjs, read by src/lib/docs-source.mjs), in two searchable tables: the public
// repository's own documents and the guides of the site's code.
import { docSection } from '../../../src/lib/docs.mjs';
import { pageHref } from '../../../src/lib/links.mjs';
import { plural, REPO_URL } from '../../../src/lib/site.mjs';
import type { Site } from '../../../src/data';
import { LINK } from '../../sections/Rich';
import { Sections, type Spec } from '../../sections/Sections';
import { Card, Grid, P } from '../../ui/Card';
import { Stat } from '../../ui/Stat';

export function Docs({ site }: { site: Site }) {
  const { docs } = site;
  const sections = [...new Set(docs.map((d) => docSection(d.path)))];
  const diagrams = docs.reduce((n, d) => n + (d.segments as { mermaid?: string }[]).filter((x) => x.mermaid !== undefined).length, 0);
  const specs: Spec[] = sections.map((title, i) => ({
    component: 'table', id: `docs-table-${i + 1}`, title,
    headers: ['Document', 'File', 'What it is', 'For'],
    rows: docs.filter((d) => docSection(d.path) === title).map((d) => [{ link: d.file, text: d.title }, { code: d.path }, d.description, d.audience]),
    empty: 'No document.',
  }));
  return (
    <>
      <Grid cols="sm:grid-cols-3">
        <Stat value={docs.length} label="documents" note="every Markdown file of the public repository" />
        <Stat value={sections.length} label="sections" />
        <Stat value={diagrams} label="diagrams" note="Mermaid, drawn in your browser" />
      </Grid>
      <Card title="What is here">
        <P>{plural(docs.length, 'document')} of the <a className={LINK} href={REPO_URL}>public repository</a>, each rendered as a page of this site when the site is built: the publishing contract, the licence, the guide of every folder and the conventions of the site&apos;s code. Only what the public repository already publishes is here. A link between documents stays on the site, a link to any other public file opens it on GitHub, and a link to a file that is not public is left as text.</P>
        <P>Every heading is an anchor, every page has its table of contents, and the search in the top bar finds words inside the documents. The repository&apos;s README is not repeated here: it is generated from the same data as the <a className={LINK} href={pageHref('overview')}>Overview</a>.</P>
      </Card>
      <Sections specs={specs} />
    </>
  );
}
