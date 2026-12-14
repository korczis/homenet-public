// Every other route, exported as a flat X.html: the story pages, one catalogue per kind and one
// page per entity, all from the route table (no typed page list).
import { Page } from '../../components/shell/Page';
import { metadataOf, resolve } from '../../components/pages/resolve';
import { site } from '../../src/data';

export const dynamicParams = false;

export function generateStaticParams() {
  return site().routes.filter((r) => r.slug).map((r) => ({ page: r.slug }));
}

type Props = { params: Promise<{ page: string }> };

export async function generateMetadata({ params }: Props) {
  return metadataOf(resolve((await params).page).meta);
}

export default async function Route({ params }: Props) {
  const { meta, body } = resolve((await params).page);
  return <Page meta={meta}>{body}</Page>;
}
