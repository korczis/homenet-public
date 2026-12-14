// The footer: a sitemap of every story page and catalogue (with counts) and the machine-readable
// surfaces, then the data source, the commit the site was built from, and the licence.
import { blob, REPO_URL } from '../../src/lib/deploy.mjs';
import { LINK } from '../sections/Rich';
import { Freshness } from './Freshness.client';
import type { Nav } from './Sidebar.client';

function Column({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <h2 className="mb-3 text-sm font-semibold uppercase text-gray-900 dark:text-white">{title}</h2>
      <ul className="space-y-2 text-sm text-gray-500 dark:text-gray-400">
        {links.map(([t, h]) => <li key={h}><a href={h} className="hover:underline">{t}</a></li>)}
      </ul>
    </div>
  );
}

export function Footer({ nav, built }: { nav: Nav; built: { schema: string; commit: string } }) {
  return (
    <footer className="mx-4 my-6 rounded-lg bg-white p-4 shadow-sm md:p-6 xl:p-8 dark:bg-gray-800">
      <div className="mb-6 grid grid-cols-2 gap-6 md:grid-cols-3 xl:grid-cols-5" data-sitemap>
        {nav.groups.map((g) => <Column key={g.title} title={g.title} links={g.pages.map((p) => [p.title, p.file])} />)}
        <Column title="Catalogue" links={nav.kinds.map((k) => [`${k.plural} (${k.count})`, k.index])} />
        <Column title="For machines" links={[['OpenAPI', 'api/openapi.json'], ['llms.txt', 'llms.txt'], ['Sitemap', 'sitemap.xml'], ['Search index', 'data/search.json'], ['The data (JSON)', 'data/homenet.json']]} />
      </div>
      <div className="border-t border-gray-200 pt-4 md:flex md:items-center md:justify-between dark:border-gray-700">
        <p className="mb-4 text-center text-sm text-gray-500 md:mb-0 dark:text-gray-400">
          Derived from <a className={LINK} href="data/homenet.json">public/homenet.json</a> ({built.schema}), built from
          commit <code data-commit>{built.commit}</code>.{' '}
          <a className={LINK} href={blob('LICENSE.md')} data-licence>General Honest License (GHL)</a>.
        </p>
        <a href={REPO_URL} className={`text-sm ${LINK}`}>{REPO_URL.replace('https://', '')}</a>
      </div>
      <Freshness commit={built.commit} />
    </footer>
  );
}
