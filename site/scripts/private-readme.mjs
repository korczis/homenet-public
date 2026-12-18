#!/usr/bin/env node
// The private repository's README "At a glance" section and its figures, derived from the same
// public data and the same renderers as the public README (ECharts server-side SVG for charts,
// SVG at ELK's positions for graphs). Runs only in the private repository (it has inventory/hosts.yaml).
//
//   node scripts/private-readme.mjs [--check] [--root DIR]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { summary } from '../src/lib/model.mjs';
import { KINDS, entities } from '../src/lib/routes.mjs';
import { canonical, pageUrl, siteUrl } from '../src/lib/links.mjs';
import { figures } from './figures.mjs';
import { readData } from '../src/lib/source.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_ROOT = resolve(HERE, '../..');
const MARK = /(<!-- gen:glance:begin -->\n)[\s\S]*?(<!-- gen:glance:end -->)/;

export function glance(data, eco) {
  const s = summary(data);
  const index = entities(data, eco);
  const m = data.measured;
  const up = m ? m.hosts.filter((h) => h.up).length : 0;
  const lines = [
    `| ${['Machines', 'Links', 'DNS resolvers', 'Alert rules', 'Decisions', 'Entity pages'].join(' | ')} |`,
    `|${' --- |'.repeat(6)}`,
    `| ${[s.hosts, s.links, s.resolvers, (data.observability.alerts || []).length, s.adrs, index.size].join(' | ')} |`,
    '',
    '![Topology laid out by ELK](docs/figures/topology.svg)',
    '',
  ];
  if (m) {
    lines.push(
      `Measured from ${m.vantage} on ${m.measured_at} (\`just measure\`: fping, traceroute, nmap, uname): ${up} of ${m.hosts.length} machines answered, `
        + `${m.hosts.reduce((n, h) => n + h.services.length, 0)} TCP ports were open, the way out is ${m.internet.hops.length} hops. `
        + `[Every number, by machine](${pageUrl('measured')}).`,
      '',
      '<p><img src="docs/figures/measured.svg" alt="Round trip per machine (ECharts)" width="49%"> '
        + '<img src="docs/figures/ports.svg" alt="Open ports per machine (ECharts heatmap)" width="49%"></p>',
      '',
      '![Hops to the internet (ECharts)](docs/figures/hops.svg)',
      '',
    );
  }
  lines.push(
    '<p><img src="docs/figures/roles.svg" alt="Machines, agents and paging by role (ECharts)" width="62%"> '
      + '<img src="docs/figures/os.svg" alt="Operating systems and architectures (ECharts sunburst)" width="36%"></p>',
    '',
    `Every entity has its own page on [the public site](${siteUrl()}) (rule \`project.every-entity-has-a-page\`): `
      + `${KINDS.map((k) => `[${k.plural.toLowerCase()}](${canonical(k.index)})`).join(', ')}.`,
    '',
    '![Pages per kind (ECharts)](docs/figures/catalogue.svg)',
  );
  return lines.join('\n');
}

export function render(root) {
  const { data, eco } = readData(root);
  const readmePath = join(root, 'README.md');
  const readme = readFileSync(readmePath, 'utf8');
  if (!MARK.test(readme)) throw new Error('README.md has no gen:glance markers');
  const files = { 'README.md': readme.replace(MARK, (_m, a, b) => `${a}${glance(data, eco)}\n${b}`) };
  for (const [name, svg] of Object.entries(figures(data, eco))) files[`docs/figures/${name}`] = svg;
  return files;
}

export function main(argv, { root = DEFAULT_ROOT, log = console.log } = {}) {
  if (!existsSync(join(root, 'inventory/hosts.yaml'))) {
    log('private-readme: not the private repository (no inventory/hosts.yaml); nothing to do');
    return 2;
  }
  const files = render(root);
  const stale = Object.entries(files).filter(([f, text]) => !existsSync(join(root, f)) || readFileSync(join(root, f), 'utf8') !== text);
  if (argv.includes('--check')) {
    for (const [f] of stale) log(`stale: ${f} (run: just gen)`);
    return stale.length ? 1 : 0;
  }
  for (const [f, text] of stale) {
    mkdirSync(dirname(join(root, f)), { recursive: true });
    writeFileSync(join(root, f), text);
    log(`wrote ${f}`);
  }
  return 0;
}

/* c8 ignore next 3 -- CLI entry; main() is what the tests run */
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
