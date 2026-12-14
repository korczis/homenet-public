// The 404 page (404.html on GitHub Pages, served for an unknown address at any depth; the root
// layout's DEPTH script gives it the base): what was asked for is not here; the search and the
// sidebar still lead everywhere.
import { Body, PageHeader } from '../components/shell/PageHeader';
import { Card, P } from '../components/ui/Card';
import { pageHref } from '../src/lib/links.mjs';

export const metadata = { title: { absolute: 'Not found · homenet' } };

export default function NotFound() {
  return (
    <>
      <PageHeader title="Not found" lead="There is no page at this address." crumbs={[{ title: 'Not found' }]} />
      <Body>
        <Card title="Where to look">
          <P>Every machine, link, service and decision has its own page: find it with the search in the navbar (on a phone, its search button; on a keyboard, press /), or start from the <a className="font-medium text-primary-700 hover:underline dark:text-primary-500" href={pageHref('overview')}>Overview</a>.</P>
        </Card>
      </Body>
    </>
  );
}
