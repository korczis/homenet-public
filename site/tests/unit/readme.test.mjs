import { describe, expect, it, vi } from 'vitest';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as r from '../../scripts/readme.mjs';
import { publicTree } from './helpers.mjs';
import * as f from '../../scripts/figures.mjs';
import { readData } from '../../src/lib/source.mjs';
import { ecosystemGraph } from '../../src/lib/model.mjs';

const { data, eco } = readData();

describe('frontmatter and the folder map', () => {
  it('parses frontmatter', () => {
    expect(r.frontmatter('---\ntitle: "A: b"\nnone\n---\n# x')).toEqual({ title: 'A: b' });
    expect(r.frontmatter('# no frontmatter')).toBeNull();
  });

  it('maps folders with READMEs and skips build output', () => {
    const root = publicTree();
    const map = r.folderMap(root);
    expect(map.map((m) => m.path)).toContain('site/src/lib');
    expect(map.some((m) => m.path.includes('node_modules'))).toBe(false);
    expect(map.every((m) => m.title && m.description && m.audience)).toBe(true);
    writeFileSync(join(root, 'site/src/README.md'), '# no frontmatter\n');
    expect(r.folderMap(root).find((m) => m.path === 'site/src')).toEqual({ path: 'site/src', title: 'src', description: '', audience: '' });
  });
});

describe('README', () => {
  it('describes relations in words', () => {
    const g = ecosystemGraph(eco, eco.center);
    expect(r.relationText(g, 'algoglyph')).toMatch(/(^|; )([\w.-]+, )*homenet(, [\w.-]+)* uses it/);
    expect(r.relationText(g, 'prismatic-majordomus')).toMatch(/supervised by it: \d+ repositories/);
  });

  it('derives every number and links every page', () => {
    const text = r.renderReadme(data, eco, [{ path: 'site', title: 'site', description: 'd', audience: 'a' }]);
    expect(text.startsWith('---\ntitle: homenet\n')).toBe(true);
    expect(text).toContain(`${data.hosts.length} machines, ${data.links.length} links`);
    expect(text).toContain('](https://korczis.github.io/homenet-public/dns.html)');
    expect(text).toContain('| [`site/`](site/) | **site**: d | a |');
    expect((text.match(/```mermaid/g) || []).length).toBe(7);
  });

  it('omits the route example when there is no away host', () => {
    const home = { ...data, hosts: data.hosts.map((h) => ({ ...h, attachment: h.attachment === 'tailnet' ? 'lan' : h.attachment })) };
    expect(r.renderReadme(home, eco, [])).not.toContain('cheapest route');
    // Every pair of nodes is linked, whatever machines the data holds, so nothing is a single way.
    const names = [...new Set(data.links.flatMap((l) => [l.from, l.to]))];
    const mesh = names.flatMap((from, i) => names.slice(i + 1).map((to) => ({ from, to, kind: 'wifi', cost: 9 })));
    const noChoke = { ...data, links: [...data.links, ...mesh] };
    expect(r.renderReadme(noChoke, eco, [])).not.toContain('single points of failure on it');
  });
});

describe('main', () => {
  it('refuses the private repository', () => {
    const err = [];
    const root = publicTree();
    mkdirSync(join(root, 'inventory'));
    expect(r.main(['--root', root], { err: (m) => err.push(m) })).toBe(2);
    expect(err[0]).toMatch(/private repository/);
  });

  it('writes, then checks, then catches a stale figure', () => {
    const root = publicTree();
    const log = [];
    const io = { log: (m) => log.push(m), err: (m) => log.push(m) };
    expect(r.main(['--root', root, '--check'], io)).toBe(1);
    expect(r.main(['--root', root], io)).toBe(0);
    expect(r.main(['--root', root, '--check'], io)).toBe(0);
    writeFileSync(join(root, 'docs/figures/os.svg'), 'stale');
    expect(r.main(['--root', root, '--check'], io)).toBe(1);
    expect(log.join('\n')).toContain('stale: docs/figures/os.svg');
    expect(r.main(['--root', root], io)).toBe(0);
    expect(log.at(-1)).toMatch(/1 changed/);
    expect(readFileSync(join(root, 'docs/figures/os.svg'), 'utf8')).toContain('<svg');
  });
});

describe('figures', () => {
  it('renders every figure as SVG with labels', () => {
    const all = f.figures(data, eco);
    expect(Object.keys(all)).toEqual(['measured.svg', 'hops.svg', 'ports.svg', 'catalogue.svg', 'topology.svg', 'roles.svg', 'os.svg', 'ecosystem.svg', 'languages.svg']);
    expect(Object.keys(f.figures({ ...data, measured: null }, eco))).not.toContain('measured.svg');
    for (const svg of Object.values(all)) {
      expect(svg).toMatch(/^<svg/);
      expect((svg.match(/<text/g) || []).length).toBeGreaterThan(3);
    }
  });

  it('is deterministic', () => {
    expect(f.figures(data, eco)).toEqual(f.figures(data, eco));
  });

  it('draws a graph without a legend and with a role it does not know', () => {
    const svg = f.graphSvg({ nodes: [{ id: 'a', label: 'a', x: 0, y: 0, r: 5, color: '#000' }], edges: [], width: 100, height: 100, title: 't' });
    expect(svg).toContain('<circle');
    const odd = { ...data, hosts: [...data.hosts.filter((h) => h.role !== 'gateway')], links: data.links };
    expect(f.topologyFigure(odd)).toContain('<svg');
  });

  it('lays the topology out from any working directory, as the export does from the repository root', () => {
    const here = f.topologyFigure(data);
    const cwd = vi.spyOn(process, 'cwd').mockReturnValue(join(tmpdir(), 'elsewhere/site'));
    try {
      expect(f.topologyFigure(data)).toBe(here);
    } finally {
      cwd.mockRestore();
    }
  });
});

describe('contents row', () => {
  it('links every section by the anchor GitHub gives it', () => {
    expect(r.anchor('DNS: one name, two answers')).toBe('dns-one-name-two-answers');
    const out = r.withContents(['# t', 'intro', '## A b', 'x', '## C: d']);
    expect(out[2]).toBe('**Contents:** [A b](#a-b) · [C: d](#c-d)');
  });
});
