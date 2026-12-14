// Where the site's data comes from, at build time (Node only): the public data files with their
// schema checked, the optional installer, and the commit the build is made from.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { assertSchema } from './model.mjs';

// The repository root: site/ is the working directory of every yarn script and of next build.
export const rootOf = (cwd = process.cwd()) => resolve(cwd, '..');

export function commitOf(env = process.env, cwd = rootOf()) {
  if (env.SITE_COMMIT || env.GITHUB_SHA) return env.SITE_COMMIT || env.GITHUB_SHA;
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return 'unknown';
  }
}

export function readData(root = rootOf()) {
  const data = assertSchema(JSON.parse(readFileSync(join(root, 'public/homenet.json'), 'utf8')));
  const eco = JSON.parse(readFileSync(join(root, 'public/ecosystem.json'), 'utf8'));
  const installer = join(root, 'public/install.sh');
  const script = existsSync(installer) ? readFileSync(installer, 'utf8') : null;
  return { data, eco, script };
}
