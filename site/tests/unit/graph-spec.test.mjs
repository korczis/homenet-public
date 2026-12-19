// The renderer-neutral graph: src/lib/graph-spec.mjs (the GraphSpec built from the public data),
// scripts/elk-layout.mjs (ELK's positions for every arrangement) and src/lib/graph-layout.mjs
// (the same, from a page's synchronous build through a worker thread).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { MessageChannel } from 'node:worker_threads';
import { cheapestTree, clipped, egoSpec, graphSpec, pipelineSpec, relationSpec, CROWD, ROLE_LOOK, KIND_LOOK, OVERLAY_KIND } from '../../src/lib/graph-spec.mjs';
import { drawn, labelSpots, labelWidth, MIDDLE, through } from '../../src/lib/graph-preset.mjs';
import { MARGIN, NAME_PX, NARROW, READ } from '../../src/lib/graph-view.mjs';
import { entities, relationGraph, RELATION_KINDS } from '../../src/lib/routes.mjs';
import { pipeline } from '../../src/lib/model.mjs';
import { withLayouts } from '../../src/lib/graph-layout.mjs';
import { round } from '../../scripts/round-nodes.mjs';
import { flattened, layout, packed, spanning, SIZE } from '../../scripts/elk-layout.mjs';
import { serve } from '../../scripts/elk-worker.mjs';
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

describe('the GraphSpec of what an entity relates to', () => {
  const look = (k) => ({ label: k.toUpperCase(), icon: 'docs' });
  const ring = (n) => egoSpec({
    nodes: [{ id: 'c', href: 'c.html', center: true, kind: 'rule' }, ...Array.from({ length: n }, (_, i) => ({ id: `n${i}`, href: `n${i}.html`, center: false, kind: 'term' }))],
    edges: Array.from({ length: n }, (_, i) => ({ source: 'c', target: `n${i}`, kind: i ? 'uses' : 'wire', cost: 1 })),
  }, { look });

  it('names each node by its kind, colours each kind of link, and says it on the link until there are too many', () => {
    const s = ring(2);
    expect(s.nodes.map((n) => [n.id, n.href, n.group, n.sub, n.icon])).toEqual([['c', 'c.html', 'rule', 'RULE', 'docs'], ['n0', 'n0.html', 'term', 'TERM', 'docs'], ['n1', 'n1.html', 'term', 'TERM', 'docs']]);
    expect(s.key).toBe('groups');
    expect(s.kinds[0]).toEqual({ id: 'wire', label: 'gigabit cable', ...KIND_LOOK.wire });
    expect(s.kinds[1]).toMatchObject({ id: 'uses', label: 'uses', line: 'solid' });
    expect(ring(CROWD).edges.every((e) => e.always)).toBe(true);
    // in a crowd the first link of a kind says it, and the legend counts them
    expect(ring(CROWD + 1).edges.filter((e) => e.always).length).toBe(ring(CROWD + 1).kinds.length);
    expect(ring(CROWD + 1).kinds[0].label).toMatch(/ \(\d+\)$/);
  });

  it('shortens a long name after a word and keeps the whole one', () => {
    expect(clipped('core')).toBe('core');
    expect(clipped('ADR 0002: Monitoring, reporting and alerting on core')).toBe('ADR 0002: Monitoring, reporting and…');
    expect(clipped('a-missing-or-cancelled-check-is-not-a-failed-one')).toBe('a-missing-or-cancelled-check-is-not…');
    const s = egoSpec({ nodes: [{ id: 'x'.repeat(50), href: 'x.html', center: true, kind: 'rule' }], edges: [] }, { look });
    expect([s.nodes[0].label, s.nodes[0].whole]).toEqual([`${'x'.repeat(36)}…`, 'x'.repeat(50)]);
  });
});

describe('the GraphSpec of the relations of a kind', () => {
  const node = (name, group) => ({ id: name, name, href: `${name}.html`, group });

  it('drops the group from a name unless two would be one, and leaves out what nothing relates to', () => {
    const s = relationSpec({
      nodes: [node('fleet.a', 'fleet'), node('project.a', 'project'), node('fleet.b', 'fleet'), node('fleet.alone', 'fleet')],
      edges: [{ source: 'fleet.b', target: 'fleet.a', kind: 'needs' }, { source: 'fleet.b', target: 'project.a', kind: 'calls' }],
    }, { icon: 'docs', noun: 'rule' });
    expect(s.nodes.map((n) => [n.label, n.whole, n.sub, n.size])).toEqual([['fleet.a', 'fleet.a', 'rule, fleet', 1], ['project.a', 'project.a', 'rule, project', 1], ['b', 'fleet.b', 'rule, fleet', 2]]);
    expect(s.edges.every((e) => e.directed && !e.always)).toBe(true);
    expect(s.kinds.map((k) => [k.id, k.slot, k.line])).toEqual([['needs', null, 'solid'], ['calls', null, 'dashed']]);
    expect(s.groups.map((g) => [g.id, g.slot])).toEqual([['fleet', 0], ['project', 1]]);
    // a link of the network has no direction and keeps its own look
    const net = relationSpec({ nodes: [node('a', 'server'), node('b', 'node')], edges: [{ source: 'a', target: 'b', kind: 'wifi' }] }, { icon: 'network', noun: 'node' });
    expect([net.edges[0].directed, net.kinds[0].line, net.kinds[0].slot]).toEqual([false, KIND_LOOK.wifi.line, KIND_LOOK.wifi.slot]);
    expect(net.nodes.map((n) => n.sub)).toEqual(['node, server', 'node']);
    expect(relationSpec({ nodes: [node('a', 'term'), node('b', 'term')], edges: [{ source: 'a', target: 'b', kind: 'see' }] }, { icon: 'docs', noun: 'term' }).nodes[0].sub).toBe('term');
  });

  it('lays them out from the top down by ELK, round every node, and within a page however many there are', async () => {
    const of = (n, edges) => relationSpec({ nodes: Array.from({ length: n }, (_, i) => node(`n${i}`, 'g')), edges }, { icon: 'docs', noun: 'rule' });
    const few = await layout(of(3, [{ source: 'n0', target: 'n1', kind: 'needs' }, { source: 'n0', target: 'n2', kind: 'needs' }]));
    expect(Object.keys(few)).toEqual(['flow']);
    expect(few.flow.wide.nodes.n0.y).toBeLessThan(few.flow.wide.nodes.n1.y);
    expect(few.flow.wide.shape).toBe('phone');
    const fan = of(21, Array.from({ length: 20 }, (_, i) => ({ source: 'n0', target: `n${i + 1}`, kind: 'needs' })));
    const { flow } = await layout(fan);
    // one that a laptop's column shows as well needs no other
    expect(Object.keys(flow)).toEqual(['wide']);
    expect(flow.wide.width).toBeLessThanOrEqual(MIDDLE);
    expect(through(fan, flow.wide)).toEqual([]);
  });

  // one test a kind: together they outran the limit of a test on the slowest CI runner
  it.each(RELATION_KINDS)('keeps every link of the %s catalogue round the other nodes, and lines that meet lead to one node', async (kind) => {
    const { data, eco } = readData(rootOf());
    const index = entities(data, eco);
    const s = relationSpec(relationGraph(data, index, kind), { icon: 'docs', noun: kind });
    const { wide, mid } = (await layout(s)).flow;
    expect([through(s, wide), through(s, mid)], kind).toEqual([[], []]);
    expect([wide.width <= 1040, mid.width <= MIDDLE], kind).toEqual([true, true]);
    expect([wide, mid].map((a) => Object.keys(a.nodes).length)).toEqual([s.nodes.length, s.nodes.length]);
    // the steps of two links that lie on each other belong to links into the same node
    const steps = s.edges.flatMap((e) => wide.edges[e.id].slice(1).map((q, i) => ({ to: e.target, p: wide.edges[e.id][i], q })));
    const along = (a, b, k) => Math.abs(a.p[k] - a.q[k]) < 0.1 && Math.abs(b.p[k] - b.q[k]) < 0.1 && Math.abs(a.p[k] - b.p[k]) < 1
      && Math.min(Math.max(a.p[1 - k], a.q[1 - k]), Math.max(b.p[1 - k], b.q[1 - k])) - Math.max(Math.min(a.p[1 - k], a.q[1 - k]), Math.min(b.p[1 - k], b.q[1 - k])) > 1;
    const shared = steps.flatMap((a, i) => steps.slice(i + 1).filter((b) => a.to !== b.to && (along(a, b, 0) || along(a, b, 1))).map((b) => `${a.to} and ${b.to}`));
    expect([...new Set(shared)], kind).toEqual([]);
  });

  it('packs the parts side by side, then under each other, and a part too wide for the page alone', () => {
    const at = packed([[{ w: 60, h: 100 }], [{ w: 20, h: 40 }, { w: 30, h: 80 }], [{ w: 20, h: 40 }], [{ w: 200, h: 10 }]], 100, 10);
    expect(at.map(({ x, y }) => [x, y])).toEqual([[0, 0], [70, 0], [70, 50], [0, 110]]);
  });
});

// The same rule the browser test holds the pages to, at 390, 1024 and 1440 px (graph-labels.spec.mjs),
// on the positions alone: in a routed arrangement no line runs behind a node that is not its end, and
// no label stands on a node or on another label, whichever node the reader chose. The overlay (the
// tailnet links of machines that also have a cable) is held to it as well: the route finder lights it.
describe('the large graphs', () => {
  const { data } = readData(rootOf());
  const topology = graphSpec(data, { href: () => undefined });
  const steps = pipelineSpec(pipeline(data), { href: () => undefined });
  const over = (a, b) => a.x < b.x + b.w - 2 && b.x < a.x + a.w - 2 && a.y < b.y + b.h - 2 && b.y < a.y + a.h - 2;
  const faults = (s, at) => [
    ...through(s, at).map((x) => x.join(' behind ')),
    ...[null, ...s.nodes.map((n) => n.id)].flatMap((n) => {
      const shown = s.edges.filter((e) => e.always || e.source === n || e.target === n);
      const labels = Object.entries(labelSpots(shown, at)).map(([id, [x, y]]) => { const w = labelWidth(s.edges.find((e) => e.id === id).label); return { id, x: x - w / 2, y: y - 17, w, h: 18 }; });
      const things = Object.entries(at.nodes).flatMap(([id, b]) => drawn(b, at.shape).map((d) => ({ id, ...d })));
      return labels.flatMap((l, i) => [...things, ...labels.slice(i + 1)].filter((t) => over(l, t)).map((t) => `${n} chosen: label ${l.id} on ${t.id}`));
    }),
  ];

  it('have every routed line round the nodes and every label clear, in every arrangement', async () => {
    const { tree } = await layout(topology);
    const { preset } = await layout(steps);
    expect([Object.keys(tree), Object.keys(preset)]).toEqual([['wide', 'mid', 'narrow'], ['wide', 'narrow']]);
    for (const [name, at] of Object.entries(tree)) expect(faults(topology, at), `tree ${name}`).toEqual([]);
    for (const [name, at] of Object.entries(preset)) expect(faults(steps, at), `pipeline ${name}`).toEqual([]);
    // a link keeps its direction, whichever way the tree runs along it
    const { source, id } = topology.edges.find((e) => !e.overlay);
    const [x, y] = tree.narrow.edges[id][0];
    const b = tree.narrow.nodes[source];
    expect(x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h).toBe(true);
  });

  it('have names of 12 px or more in the narrowest box that shows each arrangement', async () => {
    const { tree, force } = await layout(topology);
    const { preset } = await layout(steps);
    const px = (at, box, { left, right }) => ((box - left - right) / at.width) * NAME_PX[at.shape];
    for (const at of [tree.narrow, preset.narrow]) expect(px(at, 326, MARGIN.narrow)).toBeGreaterThanOrEqual(READ);
    for (const at of [tree.mid, force.wide, preset.wide]) expect(px(at, NARROW, MARGIN.wide)).toBeGreaterThanOrEqual(READ);
  });
});

describe('a line round the nodes', () => {
  const box = (x, y) => ({ x, y, w: 96, h: 58 });
  // two nodes with a third between them
  const nodes = { a: box(0, 0), b: box(0, 100), c: box(0, 200) };
  const steps = (line) => line.slice(1).map((p, i) => [p[0] - line[i][0], p[1] - line[i][1]]);

  it('leaves a card and a round icon at a side, turns right angles only, and keeps off the node between', () => {
    for (const shape of ['card', 'phone']) {
      const line = round(nodes, shape, ['a', 'c'], [], 3);
      expect(steps(line).every(([x, y]) => (x === 0) !== (y === 0)), shape).toBe(true);
      expect(through({ edges: [{ id: 'l', source: 'a', target: 'c' }] }, { nodes, shape, edges: { l: line } })).toEqual([]);
      expect(Math.min(...line.map(([x]) => x)) < 0 || Math.max(...line.map(([x]) => x)) > 96).toBe(true);
    }
    // nothing between them: straight from the one to the other
    expect(round({ a: box(0, 0), c: box(0, 200) }, 'phone', ['a', 'c'], [], 3)).toEqual([[48, 58], [48, 200]]);
  });

  it('keeps off a line already drawn where it can, and answers nothing when the way is shut', () => {
    const open = { a: box(0, 0), c: box(0, 200) };
    const taken = [[[48, 58], [48, 200]], [[0, 300], [90, 300]]];
    expect(round(open, 'phone', ['a', 'c'], taken, 3)).not.toEqual([[48, 58], [48, 200]]);
    const wall = { x: -60, y: -60, w: 216, h: 50 };
    const shut = { a: box(0, 0), c: box(0, 400), top: wall, bottom: { ...wall, y: 60 }, left: { x: -60, y: -60, w: 59, h: 200 }, right: { x: 97, y: -60, w: 59, h: 200 } };
    expect(round(shut, 'card', ['a', 'c'], [], 3)).toBe(null);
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
      for (const at of Object.values(v)) {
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

  it('starts the tree at the root, sets the part it does not reach apart, and joins compact nodes at their icons', async () => {
    const l = await layout(graphSpec(small, { href }));
    // a phone reads it from the top down
    const { nodes } = l.tree.narrow;
    expect(nodes.internet.y).toBeLessThan(nodes.gw.y);
    expect(nodes.gw.y).toBeLessThan(nodes.a.y);
    // the tailnet part (tailnet, away) stands beside the main part here, where a phone has room for it
    const main = Math.max(...['internet', 'gw', 'a', 'b'].map((n) => nodes[n].x + nodes[n].w));
    expect(Math.min(nodes.tailnet.x, nodes.away.x)).toBeGreaterThan(main);
    const ring = l.rings.wide;
    expect(ring.edges['gw--a']).toEqual(['gw', 'a'].map((n) => [ring.nodes[n].x + ring.nodes[n].w / 2, ring.nodes[n].y + 18]));
    // a card takes ELK's route for a laid-out edge, and the overlay one round the nodes between
    const wide = l.tree.wide;
    const side = (n, [x, y]) => [wide.nodes[n].x, wide.nodes[n].x + wide.nodes[n].w].includes(x) || [wide.nodes[n].y, wide.nodes[n].y + wide.nodes[n].h].includes(y);
    const line = wide.edges['tailnet--a'];
    expect([side('tailnet', line[0]), side('a', line.at(-1))]).toEqual([true, true]);
    expect(line.slice(1).every((p, i) => p[0] === line[i][0] || p[1] === line[i][1])).toBe(true);
    expect(wide.edges['gw--a'][0][0]).toBe(wide.nodes.gw.x + wide.nodes.gw.w);
  });

  it('reaches a page build through one worker thread, with the layouts ELK gives here', async () => {
    const s = graphSpec(small, { href });
    const placed = withLayouts(s);
    expect(placed.nodes).toEqual(s.nodes);
    expect(placed.layouts).toEqual(JSON.parse(JSON.stringify(await layout(s))));
  });

  it('answers each question on its port and wakes the thread that waits, also when ELK fails', async () => {
    const { port1, port2 } = new MessageChannel();
    const ready = new Int32Array(new SharedArrayBuffer(4));
    serve({ port: port2, ready });
    const ask = (text) => new Promise((ok) => { port1.once('message', ok); port1.postMessage(text); });
    const s = graphSpec(small, { href });
    expect(JSON.parse((await ask(JSON.stringify(s))).layouts)).toEqual(JSON.parse(JSON.stringify(await layout(s))));
    expect(Atomics.load(ready, 0)).toBe(1);
    expect((await ask('{}')).error).toBeTruthy();
    port1.close();
  });

  it('tells the build which graph ELK refused, and gives up on one that takes too long', () => {
    const s = graphSpec(small, { href });
    expect(() => withLayouts({ ...s, layout: undefined })).toThrow('ELK could not lay out a graph');
    const late = { ...s, layout: { ...s.layout, asked: 'late' } };
    expect(() => withLayouts(late, undefined, 0)).toThrow(`no layout of ${s.nodes.length} nodes after 0 ms`);
    // the next graph gets a new worker, not the late answer
    expect(withLayouts(late).nodes).toEqual(s.nodes);
  });

  it('lays out the real network the same way twice, whatever pages its nodes link to', async () => {
    const [once, again] = [await layout(spec), await layout(spec)].map((l) => JSON.parse(JSON.stringify(l)));
    expect(once).toEqual(again);
    const moved = withLayouts({ ...spec, nodes: spec.nodes.map((n) => ({ ...n, href: `${n.id}.html` })) });
    expect(moved.layouts).toEqual(withLayouts(spec).layouts);
    expect(moved.layouts).toEqual(once);
    expect(moved.nodes[0].href).toBe(`${spec.nodes[0].id}.html`);
    expect(JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).dependencies.elkjs).toBeTruthy();
  });
});

describe('a network with a second way in', () => {
  const link = (from, to, cost, kind = 'wire') => ({ from, to, cost, kind });
  const links = [link('net', 'gw', 1), link('gw', 'sw', 1), link('gw', 'core', 1), link('sw', 'core', 1),
    link('sw', 'pi', 1), link('gw', 'pi', 5, 'wifi'), link('tailnet', 'pi', 2, 'tailnet'), link('tailnet', 'lap', 2, 'tailnet')];
  it('lays out the cheapest way in to every node; the backups and the tunnels of cabled machines are drawn over it', () => {
    expect([...cheapestTree(links.filter((l) => l.kind !== 'tailnet'), 'net')].map((l) => `${l.from}-${l.to}`).sort()).toEqual(['gw-core', 'gw-sw', 'net-gw', 'sw-pi']);
    const hosts = ['gw', 'sw', 'core', 'pi', 'lap'].map((name) => ({ name, role: 'server' }));
    const spec = graphSpec({ hosts, links }, { href: () => undefined, root: 'net' });
    expect(spec.edges.filter((e) => e.overlay).map((e) => e.id).sort()).toEqual(['gw--pi', 'sw--core', 'tailnet--pi']);
    // a graph whose root no link reaches has no tree to keep to: every cable shapes it
    expect(graphSpec({ hosts, links }, { href: () => undefined, root: 'nowhere' }).edges.filter((e) => e.overlay).map((e) => e.id)).toEqual(['tailnet--pi']);
  });
});
