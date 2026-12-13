#!/usr/bin/env node
// Wait, a bounded number of times, until production serves a given commit (revision.txt).
//
//   node scripts/served.mjs --url URL --commit SHA [--tries 30] [--delay 10]
//
// Exit 0 when served, 10 when still behind after the last try, 12 when it cannot tell.
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export async function servedCommit(fetchImpl, url) {
  const res = await fetchImpl(new URL(`revision.txt?t=${Date.now()}`, url), { cache: 'no-store' });
  if (!res.ok) throw new Error(`revision.txt: HTTP ${res.status}`);
  return (await res.text()).trim();
}

export async function waitServed({ fetchImpl = globalThis.fetch, url, commit, tries = 30, delay = 10, sleep, log = console.log }) {
  const wait = sleep || ((s) => new Promise((ok) => setTimeout(ok, s * 1000)));
  let last = null;
  let errors = 0;
  for (let i = 1; i <= tries; i += 1) {
    try {
      last = await servedCommit(fetchImpl, url);
      if (last === commit) {
        log(`served: ${commit} after ${i} tries`);
        return 0;
      }
    } catch (e) {
      errors += 1;
      log(`try ${i}: ${e.message}`);
    }
    if (i < tries) await wait(delay);
  }
  log(`not served after ${tries} tries: production has ${last || 'nothing readable'}, expected ${commit}`);
  return errors === tries ? 12 : 10;
}

export async function main(argv, deps = {}) {
  const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
  const url = arg('--url');
  const commit = arg('--commit');
  if (!url || !commit) {
    (deps.log || console.error)('usage: served.mjs --url URL --commit SHA [--tries N] [--delay S]');
    return 2;
  }
  return waitServed({ ...deps, url, commit, tries: Number(arg('--tries', 30)), delay: Number(arg('--delay', 10)) });
}

/* c8 ignore next 3 -- CLI entry; main() is what the tests run */
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; });
}
