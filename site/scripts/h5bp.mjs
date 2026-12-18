#!/usr/bin/env node
// Write the HTML5 Boilerplate files into the export, after `next build` and scripts/build.mjs
// (`yarn build`): manifest.webmanifest, icon.svg, icon.png and apple-touch-icon.png (next/og draws
// the mark), humans.txt and .well-known/security.txt, all from src/lib/h5bp.mjs. The site has no
// route handlers (rule project.site-static-only), so files a route would serve are written here.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ImageResponse } from 'next/og.js';
import { entities } from '../src/lib/routes.mjs';
import { readData, rootOf } from '../src/lib/source.mjs';
import { readDocs } from '../src/lib/docs-source.mjs';
import { h5bpFiles, iconElement } from '../src/lib/h5bp.mjs';

const SITE = resolve(fileURLToPath(new URL('..', import.meta.url)));
const pkg = JSON.parse(await import('node:fs').then((fs) => fs.readFileSync(join(SITE, 'package.json'), 'utf8')));
export const COMPONENTS = ['next', 'react', 'flowbite-react', 'echarts', '@xyflow/react', 'elkjs', 'mermaid'];

export async function png(px) {
  return Buffer.from(await new ImageResponse(iconElement(px), { width: px, height: px }).arrayBuffer());
}

export async function writeH5bp({ out = join(SITE, 'out'), root = rootOf(SITE) } = {}) {
  const { data, eco } = readData(root);
  const index = entities(data, eco, readDocs(root));
  const deps = Object.fromEntries(COMPONENTS.map((d) => [d, pkg.dependencies[d]]));
  const files = h5bpFiles(data, index, deps);
  const put = (name, body) => {
    mkdirSync(dirname(join(out, name)), { recursive: true });
    writeFileSync(join(out, name), body);
  };
  for (const [name, body] of Object.entries(files.text)) put(name, body);
  for (const [name, px] of Object.entries(files.png)) put(name, await png(px));
  return [...Object.keys(files.text), ...Object.keys(files.png)];
}

export async function main(argv, { log = console.log, err = console.error } = {}) {
  const i = argv.indexOf('--out');
  try {
    const written = await writeH5bp(i >= 0 ? { out: resolve(argv[i + 1]) } : {});
    log(`h5bp: wrote ${written.join(', ')}`);
    return 0;
  } catch (e) {
    err(`h5bp: ${e.message}`);
    return 1;
  }
}

/* c8 ignore next 3 -- CLI entry; main() is what the tests run */
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2));
}
