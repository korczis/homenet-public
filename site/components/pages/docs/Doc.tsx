// One document of the public repository (docs-<slug>.html), rendered at build time by
// src/lib/docs.mjs: the Markdown in Pro typography with anchored headings, its Mermaid diagrams
// drawn by the viz layer, and an aside with the table of contents and the file on GitHub.
import { crumbs, KIND, pager } from '../../../src/lib/routes.mjs';
import { blob } from '../../../src/lib/deploy.mjs';
import { canonical, siteUrl } from '../../../src/lib/links.mjs';
import type { Site } from '../../../src/data';
import type { PageMeta } from '../../shell/Page';
import { Card } from '../../ui/Card';
import { Mermaid } from '../../viz/Mermaid.client';
import { A } from '../../ui/Link';
import { bit } from '../../ui/Bi';

const docOf = (site: Site, slug: string) => site.docs.find((d) => d.slug === slug)!;

// The head of a document's page: an entity of the kind `doc`, a TechArticle based on its file.
export function docMeta(site: Site, slug: string): PageMeta {
  const d = docOf(site, slug);
  const e = site.index.get(`doc:${slug}`);
  const at = (x: { file: string; title: string } | null) => (x ? { file: x.file, title: x.title } : null);
  const { prev, next } = pager(site.index, e);
  return {
    // The document is a verbatim technical body; its lead (the file's description) is set aside,
    // English on purpose, like the body (src/lib/bilingual.mjs data-lang-aside).
    file: e.file, title: e.title, lead: e.lead, leadAside: true, kindLabel: KIND.doc.label,
    crumbs: crumbs(e),
    pager: { prev: at(prev), next: at(next) },
    jsonld: {
      '@context': 'https://schema.org', '@type': KIND.doc.schema, name: e.title, description: e.lead, url: canonical(e.file),
      isBasedOn: blob(d.path), isPartOf: { '@type': 'WebSite', name: 'homenet', url: siteUrl() },
    },
  };
}

// Pro typography for rendered Markdown, as Tailwind variants on the wrapper.
export const PROSE = [
  'text-base text-gray-600 dark:text-gray-400',
  '[&_h2]:mt-8 [&_h2]:mb-3 [&_h2]:scroll-mt-20 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-gray-900 dark:[&_h2]:text-white',
  '[&_h3]:mt-6 [&_h3]:mb-2 [&_h3]:scroll-mt-20 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-gray-900 dark:[&_h3]:text-white',
  '[&_h4]:mt-4 [&_h4]:mb-2 [&_h4]:scroll-mt-20 [&_h4]:font-semibold [&_h4]:text-gray-900 dark:[&_h4]:text-white',
  '[&_p]:mb-4 [&_ul]:mb-4 [&_ul]:ms-5 [&_ul]:list-disc [&_ul]:space-y-1 [&_ol]:mb-4 [&_ol]:ms-5 [&_ol]:list-decimal [&_ol]:space-y-1',
  '[&_a]:font-medium [&_a]:text-primary-700 hover:[&_a]:underline dark:[&_a]:text-primary-300',
  // A glossary term (src/lib/docs.mjs linkTerms): underlined with dots, its definition on hover.
  '[&_.term-link]:underline [&_.term-link]:decoration-dotted [&_.term-link]:underline-offset-4',
  '[&_.doc-anchor]:me-2 [&_.doc-anchor]:text-gray-300 hover:[&_.doc-anchor]:text-primary-600 dark:[&_.doc-anchor]:text-gray-600',
  '[&_pre]:mb-4 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-gray-50 [&_pre]:p-4 [&_pre]:text-sm dark:[&_pre]:bg-gray-900 [&_pre_code]:bg-transparent [&_pre_code]:p-0',
  '[&_table]:mb-4 [&_table]:w-full [&_table]:text-left [&_table]:text-sm [&_thead]:bg-gray-50 [&_thead]:text-xs [&_thead]:uppercase [&_thead]:text-gray-700 dark:[&_thead]:bg-gray-700 dark:[&_thead]:text-gray-300',
  '[&_th]:px-4 [&_th]:py-2 [&_td]:px-4 [&_td]:py-2 [&_tbody_tr]:border-b [&_tbody_tr]:border-gray-200 dark:[&_tbody_tr]:border-gray-700',
  '[&_blockquote]:mb-4 [&_blockquote]:border-s-4 [&_blockquote]:border-gray-300 [&_blockquote]:ps-4 [&_blockquote]:italic dark:[&_blockquote]:border-gray-600',
  '[&_hr]:my-6 [&_hr]:border-gray-200 dark:[&_hr]:border-gray-700 [&_img]:max-w-full [&_strong]:text-gray-900 dark:[&_strong]:text-white',
].join(' ');

export function Doc({ site, slug }: { site: Site; slug: string }) {
  const d = docOf(site, slug);
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-4">
      <Card className="min-w-0 xl:col-span-3">
        {/* The rendered Markdown is the verbatim document, English on purpose: the bilingual gate
            (src/lib/bilingual.mjs) sets a data-lang-aside subtree aside. The chrome around it is bilingual. */}
        <article id="doc-body" data-doc={d.slug} data-lang-aside className={PROSE}>
          {(d.segments as { html?: string; mermaid?: string }[]).map((s, i) => (s.mermaid !== undefined
            ? <div key={i} className="mb-4"><Mermaid source={s.mermaid} label={`Diagram ${i + 1} of ${d.title}`} /></div>
            : <div key={i} className="overflow-x-auto" dangerouslySetInnerHTML={{ __html: s.html! }} />))}
        </article>
      </Card>
      <aside className="space-y-4 xl:sticky xl:top-20 xl:self-start">
        <Card title={bit('Na této stránce', 'On this page')}>
          {d.toc.length ? (
            // The contents are the document's own headings, verbatim: set aside like the body.
            <ul id="doc-toc" data-lang-aside className="space-y-1 text-sm">
              {d.toc.map((t) => (
                <li key={t.id} className={t.depth === 3 ? 'ms-4' : ''}><A href={`#${t.id}`}>{t.text}</A></li>
              ))}
            </ul>
          ) : <p className="text-sm text-gray-500 dark:text-gray-400">{bit('Žádné oddíly', 'No sections')}</p>}
        </Card>
        <Card title={bit('Soubor', 'The file')}>
          <p className="mb-2 text-sm text-gray-500 dark:text-gray-400"><code>{d.path}</code></p>
          {d.audience ? <p className="mb-2 text-sm text-gray-500 dark:text-gray-400">{bit('Pro koho', "Who it's for")}: <span data-lang-aside>{d.audience}</span></p> : null}
          <A className="text-sm" href={blob(d.path)}>{bit('Otevřít na GitHubu', 'Read it on GitHub')}</A>
        </Card>
      </aside>
    </div>
  );
}
