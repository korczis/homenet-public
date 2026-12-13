import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { algoglyphPaths, shortestPath, ALGOGLYPH_URL } from '../../src/lib/model.mjs';
import { routesCard, network } from '../../src/lib/pages.mjs';
import { pathLines } from '../../scripts/readme.mjs';

const data = JSON.parse(readFileSync(new URL('../../../public/homenet.json', import.meta.url), 'utf8'));

describe('algoglyph paths', () => {
  const g = algoglyphPaths(data);

  it('lists sources, targets and routes with numeric costs', () => {
    expect(g.version).toBe(data.paths.algoglyph);
    expect(g.routes.length).toBe(data.paths.paths.length);
    expect(g.to).toEqual([...new Set(data.paths.paths.map((r) => r.to))].sort());
    expect(g.routes.every((r) => typeof r.cost === 'number')).toBe(true);
    const r = g.routes[0];
    expect(g.route(r.from, r.to)).toEqual(r);
    expect(g.route(g.to[0], g.to[0])).toBeNull();
  });

  it('agrees with the site\'s own Dijkstra on every cost', () => {
    for (const r of g.routes) expect(shortestPath(data, r.from, r.to).cost).toBe(r.cost);
  });

  it('renders the card, and nothing without paths', () => {
    const html = routesCard(data);
    expect(html).toContain('id="route-from"');
    expect(html).toContain(ALGOGLYPH_URL);
    expect(html).toContain(`computed by <a`);
    expect(network(data)).toContain('Shortest paths, computed by algoglyph');
    const none = { ...data, paths: undefined };
    expect(algoglyphPaths(none)).toMatchObject({ version: null, routes: [], from: [], to: [] });
    expect(routesCard(none)).toBe('');
    expect(pathLines(none)).toEqual([]);
    const md = pathLines(data).join('\n');
    expect(md).toContain('| From |');
    expect(md).toContain(' - |');
    expect(pathLines({ ...data, paths: { paths: data.paths.paths } }).join('\n')).not.toContain(`algoglyph](${ALGOGLYPH_URL}) ${data.paths.algoglyph}`);
    expect(routesCard({ ...data, paths: { paths: data.paths.paths } })).not.toContain(`algoglyph</a> ${data.paths.algoglyph}`);
  });
});
