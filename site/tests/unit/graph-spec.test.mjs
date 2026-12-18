// The renderer-neutral graph: src/lib/graph-spec.mjs (the GraphSpec built from the public data),
// scripts/elk-layout.mjs (ELK's positions for every arrangement) and src/lib/graph-layout.mjs
// (the same, from a page's synchronous build through a child process).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { graphSpec, ROLE_LOOK, KIND_LOOK, OVERLAY_KIND } from '../../src/lib/graph-spec.mjs';
import { withLayouts } from '../../src/lib/graph-layout.mjs';
import { flattened, layout, main, spanning, SIZE } from '../../scripts/elk-layout.mjs';
import { readData, rootOf } from '../../src/lib/source.mjs';
import { roleNoun } from '../../src/lib/site.mjs';

const { data } = readData(rootOf());
const href = (n) => `network.html?node=${n}`;
const spec = graphSpec(data, { href });

// A small network: a root, a gateway, two machines on a cable, one only on the overlay, and a
// machine of a role no table knows.
const small = {
  hosts: [
    { name: 'gw', role: 'gateway', tailnet: false }, { name: 'a', role: 'server', tailnet: true },
    { name: 'b', role: 'mystery', tailnet: false }, { name: 'away', role: 'workstation', tailnet: true },
  ],
  links: [
    { from: 'internet', to: 'gw', kind: 'wire', cost: 1 }, { from: 'gw', to: 'a', kind: 'wire', cost: 1 },
    { from: 'gw', to: 'b', kind: 'odd', cost: 3 }, { from: 'tailnet', to: 'a', kind: 'tailnet', cost: 5 },
    { from: 'tailnet', to: 'away', kind: 'tailnet', cost: 5 },
  ],
};

describe('the GraphSpec of the network', () => {
  it('has every node and link of the data, each node with its page', () => {
    const names = new Set([...data.hosts.map((h) => h.name), ...data.links.flatMap((l) => [l.from, l.to])]);
    expect(spec.nodes.map((n) => n.id).sort()).toEqual([...names].sort());
    expect(spec.edges).toHaveLength(data.links.length);
    for (const n of spec.nodes) expect(n.href).toBe(href(n.id));
    expect(spec.layout).toEqual({ kind: 'tree', root: 'internet' });
    for (const e of spec.edges) expect(e.label).toBe(e.kind);
  });

  it('draws each role with its look, a virtual node apart, and a link kind with its line', () => {
    const s = graphSpec(small, { href, root: 'internet' });
    const by = Object.fromEntries(s.nodes.map((n) => [n.id, n]));
    expect(by.gw).toMatchObject({ group: 'gateway', sub: roleNoun('gateway'), icon: ROLE_LOOK.gateway.icon, badges: [], virtual: false, size: 3 });
    expect(by.a).toMatchObject({ badges: ['tailnet'], icon: ROLE_LOOK.server.icon });
    expect(by.b).toMatchObject({ group: 'mystery', sub: 'mystery', icon: ROLE_LOOK.server.icon, size: 1 });
    expect(by.internet).toMatchObject({ group: 'virtual', virtual: true, sub: 'the world outside', icon: 'cloud' });
    expect(by.tailnet).toMatchObject({ icon: 'lock', sub: 'encrypted overlay' });
    expect(s.groups.find((g) => g.id === 'virtual')).toEqual({ id: 'virtual', label: 'virtual node', slot: null, icon: 'link' });
    expect(s.groups.find((g) => g.id === 'mystery')).toMatchObject({ slot: ROLE_LOOK.server.slot });
    expect(s.kinds.find((k) => k.id === 'wire')).toEqual({ id: 'wire', label: 'gigabit cable', ...KIND_LOOK.wire });
    expect(s.kinds.find((k) => k.id === 'odd')).toEqual({ id: 'odd', label: 'odd', slot: 0, line: 'solid' });
  });

  it('marks as overlay only the tunnel of a machine that also has a cable', () => {
    const s = graphSpec(small, { href });
    const overlay = Object.fromEntries(s.edges.map((e) => [e.id, e.overlay]));
    expect(overlay).toEqual({ 'internet--gw': false, 'gw--a': false, 'gw--b': false, 'tailnet--a': true, 'tailnet--away': false });
    expect(s.edges.filter((e) => e.overlay).every((e) => e.kind === OVERLAY_KIND)).toBe(true);
  });

  it('names a virtual node no table knows plainly', () => {
    const s = graphSpec({ hosts: [], links: [{ from: 'cloud-x', to: 'internet', kind: 'wire', cost: 1 }] }, { href });
    expect(s.nodes.find((n) => n.id === 'cloud-x')).toMatchObject({ sub: 'virtual node', icon: 'link' });
  });
});

describe('the layouts ELK gives a spec', () => {
  it('splits a graph into parts, each from its first node, as a spanning tree', () => {
    const edges = [{ id: 'x', source: 'r', target: 'a' }, { id: 'y', source: 'a', target: 'b' }, { id: 'z', source: 'r', target: 'b' }, { id: 'w', source: 'p', target: 'q' }];
    const parts = spanning(['q', 'r', 'a', 'b', 'p'], edges, 'r');
    expect(parts.map((p) => p.nodes)).toEqual([['r', 'a', 'b'], ['q', 'p']]);
    expect(parts[0].tree.map((e) => [e.from, e.to])).toEqual([['r', 'a'], ['r', 'b']]);
    expect(spanning(['a'], [], 'missing').map((p) => p.nodes)).toEqual([['a']]);
  });

  it('places every node and routes every edge, in every arrangement, without overlap', async () => {
    const s = graphSpec(small, { href });
    const l = await layout(s);
    expect(Object.keys(l)).toEqual(['tree', 'rings', 'force']);
    for (const [name, v] of Object.entries(l)) {
      for (const at of [v.wide, v.narrow]) {
        expect(Object.keys(at.nodes).sort(), name).toEqual(s.nodes.map((n) => n.id).sort());
        expect(Object.keys(at.edges).sort(), name).toEqual(s.edges.map((e) => e.id).sort());
        for (const pts of Object.values(at.edges)) expect(pts.length).toBeGreaterThanOrEqual(2);
        const boxes = Object.values(at.nodes);
        for (const [i, p] of boxes.entries()) {
          for (const q of boxes.slice(i + 1)) {
            const apart = p.x + p.w <= q.x || q.x + q.w <= p.x || p.y + p.h <= q.y || q.y + q.h <= p.y;
            expect(apart, `${name}: two nodes overlap`).toBe(true);
          }
        }
        expect(at.width).toBeGreaterThan(0);
        expect(at.height).toBeGreaterThan(0);
      }
    }
    expect(l.tree.wide.shape).toBe('card');
    expect(l.tree.wide.nodes.gw.w).toBe(SIZE.card[0]);
    expect([l.rings.wide.shape, l.force.wide.shape]).toEqual(['compact', 'compact']);
    for (const v of Object.values(l)) expect(v.narrow.shape).toBe('phone');
  });

  it('flattens rings until the closest two nodes over each other are 12 px apart, and no more', () => {
    const box = (x, y) => ({ x, y, w: 92, h: 56 });
    const tall = { nodes: { a: box(0, 0), b: box(0, 136), c: box(200, 10), d: box(0, 272) }, routes: {}, width: 292, height: 328 };
    const flat = flattened(tall);
    expect(Object.values(flat.nodes).map((n) => n.y)).toEqual([0, 68, 5, 136]);
    expect([flat.width, flat.height]).toEqual([292, 192]);
    expect(flat.routes).toBe(tall.routes);
    // nodes already close, or none over another, stay where they are
    expect(flattened({ nodes: { a: box(0, 0), b: box(0, 60) }, width: 92, height: 116 }).nodes.b.y).toBe(60);
    expect(flattened({ nodes: { a: box(0, 0), b: box(200, 40) }, width: 292, height: 96 }).height).toBe(96);
  });

  it('starts the tree at the root, sets the part it does not reach under it, and joins compact nodes at their icons', async () => {
    const l = await layout(graphSpec(small, { href }));
    // a phone reads it from the top down
    const { nodes } = l.tree.narrow;
    expect(nodes.internet.y).toBeLessThan(nodes.gw.y);
    expect(nodes.gw.y).toBeLessThan(nodes.a.y);
    // the tailnet part (tailnet, away) lies below the main part
    const main = Math.max(...['internet', 'gw', 'a', 'b'].map((n) => nodes[n].y + nodes[n].h));
    expect(Math.min(nodes.tailnet.y, nodes.away.y)).toBeGreaterThan(main);
    const ring = l.rings.wide;
    expect(ring.edges['gw--a']).toEqual(['gw', 'a'].map((n) => [ring.nodes[n].x + ring.nodes[n].w / 2, ring.nodes[n].y + 18]));
    // a card takes ELK's route for a laid-out edge and a straight line for the overlay
    const wide = l.tree.wide;
    const c = (n) => [wide.nodes[n].x + wide.nodes[n].w / 2, wide.nodes[n].y + wide.nodes[n].h / 2];
    expect(wide.edges['tailnet--a']).toEqual([c('tailnet'), c('a')]);
    expect(wide.edges['gw--a'][0][0]).toBe(wide.nodes.gw.x + wide.nodes.gw.w);
  });

  it('answers on its standard output as a command, and from a page build through a child process', async () => {
    const s = graphSpec(small, { href });
    let out = '';
    await main(JSON.stringify(s), (x) => { out += x; });
    expect(JSON.parse(out)).toEqual(await layout(s));
    const placed = withLayouts(s);
    expect(placed.nodes).toEqual(s.nodes);
    expect(placed.layouts).toEqual(JSON.parse(out));
  });

  it('lays out the real network the same way twice', () => {
    const a = withLayouts(spec);
    expect(a.layouts).toEqual(withLayouts(spec).layouts);
    expect(JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).dependencies.elkjs).toBeTruthy();
  });
});
