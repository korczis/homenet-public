#!/usr/bin/env node
// Generic public leak gate: refuse any IPv4 literal, IPv6 literal or MAC address (any of the
// separators `:` `-` or the dotted xxxx.xxxx.xxxx form). It knows no private word: those are
// checked only on the private side (`just leak-scan`), because a published hash of a short word
// is reversed by a dictionary. It prints file paths and counts per kind, never a match.
//
//   node scripts/leak-gate.mjs <file-or-dir>...   exit 0 clean, 1 on any finding, 2 on bad usage
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

export const IPV4 = /\b\d{1,3}(?:\.\d{1,3}){3}\b/g;
export const MAC = /\b[0-9a-f]{2}([:-])[0-9a-f]{2}(?:\1[0-9a-f]{2}){4}\b|\b[0-9a-f]{4}\.[0-9a-f]{4}\.[0-9a-f]{4}\b/gi;
// Candidates: runs of hex groups joined by colons; isIpv6 decides.
export const IPV6_CANDIDATE = /(?<![\w:.])[0-9a-f]{0,4}(?::[0-9a-f]{0,4}){2,7}(?![\w:])/gi;
export const BINARY = /\.(png|jpe?g|gif|ico|webp|woff2?|ttf|otf|eot|pdf|zip|gz)$/i;
// Build bundles are not scanned: they are compiled from npm packages pinned by yarn.lock, whose
// version strings and colour values look like addresses, and from first-party sources this gate
// scans in the tree. The data reaches a page only in its HTML and RSC payload, which are scanned.
// Every run lists each exemption with the files it skipped.
export const EXEMPT = [
  { dir: '_next', because: 'Next.js chunks: npm packages pinned by yarn.lock and first-party sources scanned in the tree; the data is in the scanned HTML and RSC payloads' },
  { dir: '.next', because: 'the Next.js build cache, never served; its export (site/out/) is scanned' },
];

// A full address has eight groups; a compressed one has exactly one `::`, at least two groups
// and a group of three or more digits (so `a::b` in code and `12:30:45` clock times pass).
export function isIpv6(text) {
  const halves = text.split('::');
  const groups = text.split(/::?/).filter(Boolean);
  if (halves.length === 1) return groups.length === 8 && text.split(':').length === 8;
  if (halves.length !== 2 || groups.length < 2 || groups.length > 7) return false;
  return groups.some((g) => g.length >= 3);
}

export function scanText(text) {
  return {
    ipv4: (text.match(IPV4) || []).length,
    ipv6: (text.match(IPV6_CANDIDATE) || []).filter(isIpv6).length,
    mac: (text.match(MAC) || []).length,
  };
}

export function walk(path) {
  if (!existsSync(path)) throw new Error(`no such path: ${path}`);
  if (!statSync(path).isDirectory()) return [path];
  return readdirSync(path).sort().filter((n) => n !== 'node_modules' && n !== '.git')
    .flatMap((n) => walk(join(path, n)));
}

export function exempt(file, root) {
  const rel = relative(root, file).split(/[\\/]/);
  return EXEMPT.find((e) => rel.includes(e.dir)) || null;
}

export function scanPaths(paths) {
  const findings = [];
  let files = 0;
  const skipped = Object.fromEntries(EXEMPT.map((e) => [e.dir, 0]));
  for (const root of paths) {
    for (const file of walk(root)) {
      if (BINARY.test(file)) continue;
      const x = exempt(file, root);
      if (x) { skipped[x.dir] += 1; continue; }
      files += 1;
      const f = scanText(readFileSync(file, 'utf8'));
      if (f.ipv4 || f.ipv6 || f.mac) findings.push({ file, ...f });
    }
  }
  return { files, skipped, findings };
}

export function main(argv, { log = console.log, err = console.error } = {}) {
  const paths = argv.filter((a) => !a.startsWith('--'));
  if (!paths.length) {
    err('usage: leak-gate.mjs <file-or-dir>...');
    return 2;
  }
  const { files, skipped, findings } = scanPaths(paths);
  for (const e of EXEMPT) log(`exempt: */${e.dir}/ (${e.because}), ${skipped[e.dir]} files`);
  for (const f of findings) err(`LEAK ${f.file}: ipv4=${f.ipv4} ipv6=${f.ipv6} mac=${f.mac}`);
  log(`leak gate: ${files} files, ${findings.length} with findings`);
  return findings.length ? 1 : 0;
}

/* c8 ignore next 3 -- CLI entry; main() is what the tests run */
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
