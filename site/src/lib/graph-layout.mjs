// A GraphSpec (src/lib/graph-spec.mjs) with its positions, at build time (Node only). ELK lays
// it out in a child process (scripts/elk-layout.mjs), because ELK answers with a promise and a
// page's data is read synchronously; the positions then ship with the page, so the browser
// never downloads a layout engine. Deterministic: the same data gives the same positions.
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { rootOf } from './source.mjs';

export function withLayouts(spec, root = rootOf()) {
  const out = execFileSync(process.execPath, [join(root, 'site/scripts/elk-layout.mjs')], {
    input: JSON.stringify(spec), encoding: 'utf8', cwd: join(root, 'site'), maxBuffer: 16 * 1024 * 1024,
  });
  return { ...spec, layouts: JSON.parse(out) };
}
