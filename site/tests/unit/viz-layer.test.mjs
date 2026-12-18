// One viz layer: a chart, graph or diagram library is imported in components/viz/ only, so the
// library that draws a view changes in one place (rule project.viz-one-layer). Browser code
// (components/, app/, src/) is checked line by line; build scripts that render README figures on
// the server (scripts/) are not browser code. A listed exception names its file and line and the
// slice that removes it, and leaves the list when it is gone (the list only shrinks).
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const SITE = new URL('../../', import.meta.url).pathname;
const VIZ = 'components/viz/';

export const LIBRARIES = ['cytoscape', 'echarts', 'mermaid', '@xyflow/react', '@xyflow/system', 'elkjs'];
const lib = LIBRARIES.map((l) => l.replace(/[/@]/g, '\\$&')).join('|');
const IMPORT = new RegExp(`(?:from\\s+|import\\s*\\(\\s*|import\\s+)['"](?:${lib})(?:/[^'"]*)?['"]`);

// Type-only imports of Cytoscape in the two views that still draw with it; each leaves this list
// when its view moves to the graph component (components/viz/Graph.client.tsx).
export const EXCEPTIONS = [
  'components/pages/network/Lab.client.tsx:6',
  'components/pages/tooling/RouteFinder.client.tsx:6',
];

const walk = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|mjs)$/.test(f) ? [p] : [];
});

// "path:line" of every line outside components/viz/ that imports a viz library.
export function imports(path, text) {
  if (path.startsWith(VIZ)) return [];
  return text.split('\n').flatMap((line, i) => (IMPORT.test(line) && !/^\s*\/\//.test(line) ? [`${path}:${i + 1}`] : []));
}

describe('one viz layer (components/viz/)', () => {
  it('no browser code outside components/viz/ imports a chart, graph or diagram library', () => {
    const files = ['components', 'app', 'src'].flatMap((d) => walk(join(SITE, d)));
    expect(files.length).toBeGreaterThan(20);
    const found = files.flatMap((f) => imports(relative(SITE, f), readFileSync(f, 'utf8')));
    expect(found.filter((f) => !EXCEPTIONS.includes(f)), 'import it through components/viz/ instead').toEqual([]);
    expect(EXCEPTIONS.filter((e) => !found.includes(e)), 'an exception that is gone leaves the list').toEqual([]);
  });

  it('refuses each form of import planted in a page, and lets components/viz/ hold them', () => {
    const planted = [
      "import cytoscape from 'cytoscape';",
      "import * as echarts from 'echarts/core';",
      "const m = await import('mermaid');",
      "import { ReactFlow } from '@xyflow/react';",
      "import '@xyflow/react/dist/style.css';",
      "import ELK from 'elkjs/lib/elk.bundled.js';",
      "import type cytoscape from 'cytoscape';",
      "// import cytoscape from 'cytoscape' in a comment",
      "import { useState } from 'react';",
    ].join('\n');
    expect(imports('components/pages/Planted.tsx', planted)).toEqual([1, 2, 3, 4, 5, 6, 7].map((n) => `components/pages/Planted.tsx:${n}`));
    expect(imports('components/viz/Planted.tsx', planted)).toEqual([]);
  });
});
