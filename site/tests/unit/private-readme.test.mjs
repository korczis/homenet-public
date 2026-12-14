import { describe, expect, it } from 'vitest';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import * as pr from '../../scripts/private-readme.mjs';
import { readData } from '../../src/lib/source.mjs';

const PUBLIC = new URL('../../../public/', import.meta.url);

function privateTree(readme = '# r\n\n<!-- gen:glance:begin -->\n<!-- gen:glance:end -->\n') {
  const root = mkdtempSync(join(tmpdir(), 'private-'));
  mkdirSync(join(root, 'public'));
  mkdirSync(join(root, 'inventory'));
  for (const f of ['homenet.json', 'ecosystem.json']) cpSync(new URL(f, PUBLIC), join(root, 'public', f));
  writeFileSync(join(root, 'inventory/hosts.yaml'), 'hosts: {}\n');
  writeFileSync(join(root, 'README.md'), readme);
  return root;
}

describe('private README', () => {
  it('derives the glance section, with and without measurements', () => {
    const { data, eco } = readData();
    const g = pr.glance(data, eco);
    expect(g).toContain('docs/figures/measured.svg');
    expect(g).toContain('| Machines | Links |');
    const bare = pr.glance({ ...data, measured: null }, eco);
    expect(bare).not.toContain('measured.svg');
    expect(bare).toContain('catalogue.svg');
  });

  it('writes, then finds nothing stale; refuses outside the private repository or without markers', () => {
    const root = privateTree();
    const log = [];
    expect(pr.main(['--check'], { root, log: (m) => log.push(m) })).toBe(1);
    expect(log.join('\n')).toContain('stale: README.md');
    expect(pr.main([], { root, log: () => {} })).toBe(0);
    expect(readFileSync(join(root, 'README.md'), 'utf8')).toContain('docs/figures/topology.svg');
    expect(pr.main(['--check'], { root, log: () => {} })).toBe(0);
    const none = mkdtempSync(join(tmpdir(), 'public-'));
    expect(pr.main([], { root: none, log: () => {} })).toBe(2);
    expect(() => pr.render(privateTree('# no markers\n'))).toThrow('no gen:glance markers');
  });
});
