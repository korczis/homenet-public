// The index route (index.html): the Overview story page.
import { Page } from '../components/shell/Page';
import { metadataOf, resolve } from '../components/pages/resolve';

export const metadata = metadataOf(resolve('').meta);

export default function Index() {
  const { meta, body } = resolve('');
  return <Page meta={meta}>{body}</Page>;
}
