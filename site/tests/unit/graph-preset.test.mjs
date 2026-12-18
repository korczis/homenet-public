// The arrangements views compute from their own centres (src/lib/graph-preset.mjs), and the
// GraphSpecs of the monitoring pipeline and of the related repositories (src/lib/graph-spec.mjs).
import { describe, expect, it } from 'vitest';
import { border, columns, drawn, grid, labelSpots, levels, linesOf, phone, preset, spread, withPreset, SIZE, ICON, LINE } from '../../src/lib/graph-preset.mjs';
import { ecoSpec, pipelineSpec, PART_LOOK, MENTION } from '../../src/lib/graph-spec.mjs';
import { ecosystemGraph, layered, pipeline, ringLayout } from '../../src/lib/model.mjs';
import { readData, rootOf } from '../../src/lib/source.mjs';

const { data, eco } = readData(rootOf());

const apart = (at) => {
  const boxes = Object.values(at.nodes);
  return boxes.every((p, i) => boxes.slice(i + 1).every((q) => p.x + p.w <= q.x || q.x + q.w <= p.x || p.y + p.h <= q.y || q.y + q.h <= p.y));
};
const spec = (ids, edges = []) => ({
  nodes: ids.map((id) => ({ id, label: id })), edges: edges.map(([source, target]) => ({ id: `${source}-${target}`, source, target })), layout: { kind: 'tree' },
});

describe('a preset arrangement', () => {
  it('scales the centres just enough that no two boxes overlap', () => {
    const centres = { a: { x: 0, y: 0 }, b: { x: 10, y: 0 }, c: { x: 0, y: 10 } };
    const s = spread(centres, SIZE.card);
    expect(s).toBe((SIZE.card[0] + 16) / 10);
    expect(spread({ a: { x: 0, y: 0 } }, SIZE.card)).toBe(1);
    const at = preset(spec(['a', 'b', 'c']), centres, 'card');
    expect(apart(at)).toBe(true);
    expect(at.shape).toBe('card');
    expect(at.nodes.a).toEqual({ x: 8, y: 8, w: SIZE.card[0], h: SIZE.card[1] });
    expect(at.width).toBe(Math.round(10 * s + SIZE.card[0] + 16));
  });

  it('runs an edge between the borders of its ends: a card side, an icon circle', () => {
    const n = { x: 0, y: 0, w: 100, h: 40 };
    expect(border(n, 'card', [500, 20])).toEqual([100, 20]);
    expect(border(n, 'card', [50, 500])).toEqual([50, 40]);
    expect(border(n, 'card', [50, 20])).toEqual([50, 20]);
    const [x, y] = border(n, 'compact', [50, ICON + 100]);
    expect([x, y]).toEqual([50, ICON + 20]);
    const at = preset(spec(['a', 'b'], [['a', 'b']]), { a: { x: 0, y: 0 }, b: { x: 100, y: 0 } }, 'compact');
    const [[x1], [x2]] = at.edges['a-b'];
    expect(x1).toBe(at.nodes.a.x + SIZE.compact[0] / 2 + 20);
    expect(x2).toBe(at.nodes.b.x + SIZE.compact[0] / 2 - 20);
  });

  it('gives a spec one arrangement, cards when wide and rows on a phone, or as asked', () => {
    const s = withPreset(spec(['a', 'b'], [['a', 'b']]), { a: { x: 0, y: 0 }, b: { x: 0, y: 50 } }, [['a'], ['b']]);
    expect(s.layout.kind).toBe('preset');
    expect([s.layouts.preset.wide.shape, s.layouts.preset.narrow.shape]).toEqual(['card', 'phone']);
    const c = withPreset(spec(['a']), { a: { x: 0, y: 0 } }, [['a']], { wide: 'compact' });
    expect(c.layouts.preset.wide.shape).toBe('compact');
    // neighbours keep the asked gap: side by side when wide, row under row on a phone
    const g = withPreset(spec(['a', 'b']), { a: { x: 0, y: 0 }, b: { x: 100, y: 0 } }, [['a'], ['b']], { gap: 80, rowGap: 32 }).layouts.preset;
    expect(g.wide.nodes.b.x - g.wide.nodes.a.x).toBe(SIZE.card[0] + 80);
    expect(g.narrow.nodes.b.y - g.narrow.nodes.a.y).toBe(SIZE.phone[1] + 32);
  });
});

describe('the arrangement for a phone', () => {
  it('ranks by distance from the root, and a part it does not reach follows under it', () => {
    const { edges } = spec([], [['r', 'a'], ['b', 'r'], ['a', 'c'], ['x', 'y']]);
    expect(levels(['r', 'a', 'b', 'c', 'x', 'y'], edges, 'r')).toEqual([['r'], ['a', 'b'], ['c'], ['x'], ['y']]);
    expect(levels(['a'], [], undefined)).toEqual([['a']]);
  });

  it('reads the layers of an arrangement that runs left to right, and free positions as rows', () => {
    const at = { c: { x: 9, y: 0 }, b: { x: 0, y: 5 }, a: { x: 0, y: 1 } };
    expect(columns(at)).toEqual([['a', 'b'], ['c']]);
    expect(grid({ ...at, d: { x: 5, y: 2 } })).toEqual([['a', 'c'], ['b', 'd']]);
  });

  it('puts at most three nodes in a row, even rows first, and fits 390 px unscaled', () => {
    const at = phone(spec([...'abcde'], [['a', 'b'], ['b', 'a'], ['b', 'c'], ['c', 'b']]), [['a'], [...'bcde']], 20);
    expect(apart(at)).toBe(true);
    const ys = Object.fromEntries(Object.entries(at.nodes).map(([id, n]) => [id, n.y]));
    expect(ys.b).toBe(ys.a + SIZE.phone[1] + 20);
    expect([ys.b, ys.d]).toEqual([ys.c, ys.e]);
    expect(at.width).toBeLessThanOrEqual(326);
    expect(at.height).toBe(ys.d + SIZE.phone[1] + 8);
    // down: from under the name to the top of the icon; up: the reverse; in a row: icon to icon
    const x = (id) => at.nodes[id].x + SIZE.phone[0] / 2;
    expect(at.edges['a-b']).toEqual([[x('a'), ys.a + SIZE.phone[1]], [x('b'), ys.b]]);
    expect(at.edges['b-a']).toEqual([[x('b'), ys.b], [x('a'), ys.a + SIZE.phone[1]]]);
    expect(at.edges['b-c']).toEqual([[x('b') + 20, ys.b + ICON], [x('c') - 20, ys.c + ICON]]);
    expect(at.edges['c-b']).toEqual([[x('c') - 20, ys.c + ICON], [x('b') + 20, ys.b + ICON]]);
  });

  it('makes a node as tall as its name, broken after hyphens, at spaces and inside a long word', () => {
    expect(['pi', 'blackbox probes', 'openttd-prismatic-bridge', 'korczis.github.io'].map(linesOf)).toEqual([1, 2, 3, 2]);
    const s = spec(['a', 'b', 'c']);
    s.nodes[0].label = 'one-two-three-four-five';
    const at = phone(s, [['a', 'b'], ['c']], 10);
    expect(at.nodes.a.h).toBe(SIZE.phone[1] + LINE * (linesOf(s.nodes[0].label) - 1));
    expect(at.nodes.b.h).toBe(SIZE.phone[1]);
    expect(at.nodes.c.y).toBe(at.nodes.a.y + at.nodes.a.h + 10);
  });

  it('sets a shown label on its line, clear of icons, names and labels before it, or in the middle when no place is clear', () => {
    const edges = { p: [[0, 0], [0, 100]], q: [[0, 0], [0, 100]], r: [[348, 18], [348, 18]], s: [[168, 18], [328, 18]] };
    const n = { x: 300, y: 0, w: 96, h: 58 };
    expect(drawn(n)).toEqual([{ x: 328, y: 0, w: 40, h: 40 }, { x: 300, y: 40, w: 96, h: 18 }]);
    const spots = labelSpots(['q', 'p', 'r', 's'].map((id) => ({ id, label: 'wire' })), { nodes: { n }, edges });
    expect(spots.q).toEqual([0, 50]);
    expect(Math.abs(spots.p[1] - 50)).toBeGreaterThanOrEqual(18);
    expect(spots.r).toEqual([348, 18]);
    expect(spots.s).toEqual([248, 18]);
  });
});

describe('the pipeline as a GraphSpec', () => {
  const p = pipeline(data);
  const s = pipelineSpec(p, { href: (part) => (part.id === 'prometheus' ? 'service-prometheus.html' : undefined) });

  it('draws every part as a card with its machine, and every edge directed', () => {
    expect(s.nodes.map((n) => n.id)).toEqual(p.nodes.map((n) => n.id));
    const prom = s.nodes.find((n) => n.id === 'prometheus');
    expect(prom).toMatchObject({ sub: prom.sub, href: 'service-prometheus.html', icon: PART_LOOK.store.icon, group: 'store' });
    expect(s.nodes.find((n) => n.id === 'phone').href).toBe(undefined);
    expect(s.edges.every((e) => e.directed)).toBe(true);
    expect(s.edges.filter((e) => e.kind === 'watch').every((e) => !e.always)).toBe(true);
    expect(s.edges.filter((e) => e.kind === 'data').every((e) => e.always && e.label)).toBe(true);
    expect(s.kinds.map((k) => k.id).sort()).toEqual(['data', 'watch']);
    expect(s.kinds.find((k) => k.id === 'data').slot).toBe(null);
  });

  it('draws a part of a group no table knows as a collector, and a kind no table knows as data', () => {
    const odd = pipelineSpec({ nodes: [{ id: 'x', label: 'x', group: 'odd', host: 'h' }], edges: [{ from: 'x', to: 'x', label: 'l', kind: 'odd' }] }, { href: () => undefined });
    expect(odd.nodes[0].icon).toBe(PART_LOOK.collect.icon);
    expect(odd.groups[0]).toMatchObject({ id: 'odd', slot: PART_LOOK.collect.slot });
    expect(odd.kinds[0]).toMatchObject({ id: 'odd', label: 'data flow' });
  });

  it('places the layers with no part over another', () => {
    const w = withPreset(s, layered(p), columns(layered(p)));
    expect(apart(w.layouts.preset.wide)).toBe(true);
    expect(apart(w.layouts.preset.narrow)).toBe(true);
  });
});

describe('the related repositories as a GraphSpec', () => {
  const g = ecosystemGraph(eco, eco.center);
  const nodes = g.nodes.map((n) => ({ ...n, file: `repo-${n.name}.html` }));
  const s = ecoSpec({ nodes, edges: g.edges, kinds: g.kinds.map((k) => k.key) });

  it('marks the centre, the supervised and the rest, and colours a kind by its place among all', () => {
    expect(s.nodes.find((n) => n.id === eco.center)).toMatchObject({ group: 'center', icon: 'overview', href: `repo-${eco.center}.html` });
    expect(s.groups.find((x) => x.id === 'center').slot).toBe(7);
    expect(s.edges.every((e) => e.directed && e.label === e.kind)).toBe(true);
    expect(s.edges.filter((e) => e.faint).every((e) => e.kind === MENTION)).toBe(true);
    const first = g.kinds[0].key;
    const without = ecoSpec({ nodes, edges: g.edges.filter((e) => e.kind !== first), kinds: g.kinds.map((k) => k.key) });
    expect(without.kinds.map((k) => k.id)).not.toContain(first);
    const second = without.kinds.find((k) => k.id === g.kinds[1].key);
    expect(second.slot).toBe(s.kinds.find((k) => k.id === g.kinds[1].key).slot);
    const all = ecoSpec({ nodes: [{ name: 'a', degree: 0, center: false, supervised: true }, { name: 'b', degree: 0, center: false, supervised: false }], edges: [], kinds: [MENTION, 'x', 'y', 'z', 'w', 'v'] });
    expect(all.nodes.map((n) => n.group)).toEqual(['supervised', 'repo']);
    expect(all.kinds).toEqual([]);
  });

  it('places the rings with no repository over another', () => {
    const w = withPreset(s, ringLayout(g.nodes.map((n) => n.name), g.edges, eco.center), levels(s.nodes.map((n) => n.id), s.edges, eco.center), { wide: 'compact' });
    expect(apart(w.layouts.preset.wide)).toBe(true);
    expect(apart(w.layouts.preset.narrow)).toBe(true);
  });
});
