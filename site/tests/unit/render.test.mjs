import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { marked } from 'marked';
import * as h from '../../src/lib/html.mjs';
import * as d from '../../src/lib/diagrams.mjs';
import * as p from '../../src/lib/pages.mjs';

const data = JSON.parse(readFileSync(new URL('../../../public/homenet.json', import.meta.url), 'utf8'));
const eco = JSON.parse(readFileSync(new URL('../../../public/ecosystem.json', import.meta.url), 'utf8'));

describe('html helpers', () => {
  it('escapes', () => {
    expect(h.esc(`<a href="x">'&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
  });

  it('renders the Flowbite pieces', () => {
    expect(h.icon('overview')).toContain('<svg class="w-6 h-6"');
    expect(h.card('B')).not.toContain('<h3');
    expect(h.card('B', { title: 'T', subtitle: 'S', id: 'i', cls: 'c' })).toMatch(/id="i".*<h3.*T.*S.*B/s);
    expect(h.card('B', { title: 'T' })).not.toContain('<p class="mb-4');
    expect(h.stat(3, 'x')).toMatch(/^<div/);
    expect(h.stat(3, 'x', 'a.html')).toMatch(/^<a href="a.html"/);
    for (const tone of ['gray', 'primary', 'green', 'red', 'yellow']) expect(h.badge('b', tone)).toContain('rounded-md');
    expect(h.badge('b')).toContain('bg-gray-100');
    expect(h.table(['A'], [['1']], { id: 't' })).toContain('id="t"');
    expect(h.table(['A'], [['1']])).not.toContain('id=');
    const f = h.frame('f', 'Title', 'body', { controls: '<i></i>' });
    expect(f).toContain('data-frame="f"');
    expect(f).toContain('role="img" aria-label="Title"');
    expect(h.select('s', 'L', ['a', ['b', 'B']], { value: 'b' })).toContain('<option value="b" selected>B</option>');
    expect(h.select('s', 'L', ['a'])).not.toContain('selected');
    expect(h.checkbox('n', 'v', 't')).toContain(' checked');
    expect(h.checkbox('n', 'v', 't', false)).not.toContain(' checked');
    expect(h.alert('x')).toContain('text-primary-800');
    expect(h.alert('x', 'yellow')).toContain('text-yellow-800');
  });
});

describe('diagrams', () => {
  it('draws every link of the topology', () => {
    const t = d.topology(data);
    expect(t.split('\n').filter((l) => l.includes('|')).length).toBe(data.links.length);
    expect(d.topology({ hosts: [], links: [{ from: 'a', to: 'b', kind: 'laser', cost: 1 }] })).toContain('a ---|laser| b');
  });

  it('writes the split-horizon sequence with and without a standby', () => {
    expect(d.dnsSequence(data)).toContain('participant S as');
    const one = { ...data, dns: { ...data.dns, resolvers: [data.dns.resolvers[0]] } };
    expect(d.dnsSequence(one)).not.toContain('participant S as');
    const noLanWorkstation = { ...data, hosts: data.hosts.filter((x) => x.role !== 'workstation' || x.attachment === 'tailnet') };
    expect(d.dnsSequence(noLanWorkstation)).toContain('(LAN)');
  });

  it('writes the other flows', () => {
    expect(d.observabilityFlow(data)).toContain('Prometheus');
    expect(d.reviewLoop()).toContain('APPROVE');
    expect(d.toolingFlow()).toContain('algoglyph');
    expect(d.kindLegend(data).length).toBe(new Set(data.links.map((l) => l.kind)).size);
    expect(d.kindLegend({ links: [{ from: 'a', to: 'b', kind: 'laser', cost: 1 }] })[0]).toBe('laser (laser, cost 1)');
  });
});

describe('pages', () => {
  const md = (s) => marked.parse(s);

  it('renders every page in the shell', () => {
    // the API page comes from the build (src/lib/api.mjs imports this module)
    const b = { ...p.bodies(data, eco, md), api: '' };
    expect(Object.keys(b).sort()).toEqual(p.PAGES.map((x) => x.id).sort());
    for (const pg of p.PAGES) {
      const html = p.shell(pg, b[pg.id], { built: { schema: data.schema, commit: 'abc' } });
      expect(html).toContain(`data-page="${pg.module || pg.id}"`);
      expect(html).toContain('<link rel="canonical"');
      expect(html).toContain('application/ld+json');
      expect(html).toContain('aria-current="page"');
      expect(html).toContain('<code data-commit>abc</code>');
    }
    expect(p.shell(p.PAGES[0], '', { built: { schema: 's', commit: 'c' } })).not.toContain('text-gray-400 md:ml-2');
  });

  it('derives the overview and network numbers', () => {
    expect(p.overview(data)).toContain(`${data.hosts.length} machines`);
    expect(p.network(data)).toContain('id="host-table"');
    const withServices = data.hosts.filter((x) => (x.services || []).length);
    expect(withServices.length).toBeGreaterThan(0);
    for (const x of withServices) for (const svc of x.services) expect(p.network(data)).toContain(`data-service="${svc}"`);
    const bare = { ...data, hosts: data.hosts.map(({ services, ...x }) => x) };
    expect(p.network(bare)).not.toContain('data-service=');
  });

  it('falls back when no route or no named endpoints exist', () => {
    const flat = { ...data, hosts: data.hosts.map((x) => ({ ...x, attachment: 'lan', tailnet: true })) };
    expect(p.tooling(flat)).toContain('From <b>');
    const split = { ...data, links: data.links.filter((l) => l.kind !== 'tailnet') };
    expect(p.tooling(split)).toContain('no route.');
  });

  it('renders the decisions and the ecosystem', () => {
    expect(p.decisions(data, md)).toContain('<table>');
    expect(p.ecosystem(eco)).toContain('id="eco-graph"');
    const bare = { ...eco, repos: [{ name: 'x y', host: 'github', url: 'https://github.com/o/x', description: '', language: '', pages: '', supervised: false }] };
    const html = p.ecosystem(bare);
    expect(html).toContain('No description.');
    expect(html).toContain('id="repo-x-y"');
    expect(p.ecosystem({ ...eco, totals: { ...eco.totals, public_active: 1, supervised: 1 } })).toContain('1 public, active repository of');
  });
});
