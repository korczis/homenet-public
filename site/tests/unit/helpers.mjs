// A minimal public-repository tree in a temporary directory, built from this checkout's public
// data and folder READMEs, for tests that must not depend on the private-side export.
import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const PUBLIC = new URL('../../../public/', import.meta.url);
const SITE = new URL('../../', import.meta.url);

export function publicTree() {
  const root = mkdtempSync(join(tmpdir(), 'public-tree-'));
  mkdirSync(join(root, 'public'));
  for (const f of ['homenet.json', 'ecosystem.json', 'relations.json', 'README.md']) {
    cpSync(new URL(f, PUBLIC), join(root, 'public', f));
  }
  mkdirSync(join(root, 'site'));
  cpSync(new URL('README.md', SITE), join(root, 'site/README.md'));
  cpSync(new URL('src', SITE), join(root, 'site/src'), { recursive: true });
  mkdirSync(join(root, 'site/node_modules/pkg'), { recursive: true });
  writeFileSync(join(root, 'site/node_modules/pkg/README.md'), '---\ntitle: dep\n---\n');
  return root;
}
