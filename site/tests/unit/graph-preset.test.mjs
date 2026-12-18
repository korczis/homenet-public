// The arrangements views compute from their own centres (src/lib/graph-preset.mjs), and the
// GraphSpecs of the monitoring pipeline and of the related repositories (src/lib/graph-spec.mjs).
import { describe, expect, it } from 'vitest';
import { around, boxes, drawn, folded, framed, grid, labelSpots, levels, linesOf, MIDDLE, middleOf, partsOf, phone, rim, shelves, spread, textWidth, through, TIGHT, wideRows, withStar, SIZE, ICON, LINE } from '../../src/lib/graph-preset.mjs';
import { readDocs } from '../../src/lib/docs-source.mjs';
import { COMPOSE, KIND, entities } from '../../src/lib/routes.mjs';
import { ecoSpec, egoSpec, pipelineSpec, PART_LOOK, MENTION } from '../../src/lib/graph-spec.mjs';
import { ecosystemGraph, pipeline, ringLayout } from '../../src/lib/model.mjs';
import { readData, rootOf } from '../../src/lib/source.mjs';

const { data, eco } = readData(rootOf());

const apart = (at) => {
  const boxes = Object.values(at.nodes);
  return boxes.every((p, i) => boxes.slice(i + 1).every((q) => p.x + p.w <= q.x || q.x + q.w <= p.x || p.y + p.h <= q.y || q.y + q.h <= p.y));
};
const spec = (ids, edges = []) => ({
  nodes: ids.map((id) => ({ id, label: id })), edges: edges.map(([source, target]) => ({ id: `${source}-${target}`, source, target })), layout: { kind: 'tree' },
});

describe('a framed arrangement', () => {
  const g = ecosystemGraph(eco, eco.center);
  const kinds = g.kinds.map((k) => k.key);
  // the graph of the repositories the relations `on` touch, as the Ecosystem page shows it
  const shown = (on) => {
    const edges = g.edges.filter((e) => on.includes(e.kind));
    const used = new Set([eco.center, ...edges.flatMap((e) => [e.from, e.to])]);
    const nodes = g.nodes.filter((n) => used.has(n.name)).map((n) => ({ ...n, file: `${n.name}.html` }));
    const s = ecoSpec({ nodes, edges, kinds });
    const ids = s.nodes.map((n) => n.id);
    const ranks = levels(ids, s.edges, eco.center);
    const centres = ringLayout(ids, edges, eco.center);
    return { s, ranks, centres, at: framed(s, centres, ranks), tight: framed(s, centres, ranks, TIGHT) };
  };

  it('keeps every node apart, whole and inside, for every choice of relations', () => {
    for (let m = 0; m < 2 ** kinds.length; m++) {
      const { s, ...both } = shown(kinds.filter((_, i) => m & (1 << i)));
      for (const at of [both.at, both.tight]) {
        expect(apart(at), `choice ${m}`).toBe(true);
        for (const n of s.nodes) {
          const b = at.nodes[n.id];
          expect(b.h).toBe(SIZE.phone[1] + LINE * (linesOf(n.label, b.w) - 1));
          expect(b.x >= 0 && b.y >= 0 && b.x + b.w <= at.width && b.y + b.h <= at.height, `${n.id} of choice ${m}`).toBe(true);
        }
      }
      // the tight one is read in a laptop's column: as wide and as tall as its box shows at 12 px
      expect(both.tight.width, `choice ${m}`).toBeLessThanOrEqual(MIDDLE);
      expect(both.tight.height, `choice ${m}`).toBeLessThanOrEqual(979);
    }
  });

  it('puts the centre in the middle, its neighbours around it, the rest on the frame in their order', () => {
    const { at, ranks, centres } = shown(kinds);
    const mid = (id) => [at.nodes[id].x + at.nodes[id].w / 2, at.nodes[id].y + at.nodes[id].h / 2];
    const [cx, cy] = mid(eco.center);
    expect(Math.abs(cx - at.width / 2)).toBeLessThan(2);
    // how far out a node stands, as a share of the half width or the half height
    const out = (id) => Math.max(Math.abs(mid(id)[0] - cx) / (at.width / 2), Math.abs(mid(id)[1] - cy) / (at.height / 2));
    const rest = ranks.slice(2).flat();
    expect(Math.max(...ranks[1].map(out))).toBeLessThan(Math.min(...rest.map(out)));
    const turn = (of) => [...rest].sort((a, b) => of(a) - of(b));
    const byRing = turn((id) => Math.atan2(centres[id].y, centres[id].x));
    const byFrame = turn((id) => Math.atan2(mid(id)[1] - cy, mid(id)[0] - cx));
    const k = byFrame.indexOf(byRing[0]);
    expect([...byFrame.slice(k), ...byFrame.slice(0, k)]).toEqual(byRing);
  });

  it('makes room in the middle for a crowd of neighbours', () => {
    const near = Array.from({ length: 14 }, (_, i) => `near-${i}`);
    const s = spec(['hub', ...near, 'far'], [...near.map((n) => ['hub', n]), ['near-0', 'far']]);
    const ids = s.nodes.map((n) => n.id);
    const at = framed(s, ringLayout(ids, s.edges.map((e) => ({ from: e.source, to: e.target })), 'hub'), levels(ids, s.edges, 'hub'));
    expect(apart(at)).toBe(true);
  });

  it('ends a line at the icon, or under the name it would run through', () => {
    const n = { x: 0, y: 0, w: 96, h: 58 };
    expect(rim(n, [48, -100])).toEqual([48, ICON - 20]);
    expect(rim(n, [500, ICON])).toEqual([68, ICON]);
    expect(rim(n, [48, 500])).toEqual([48, 58]);
    // beside the name the line leaves through its side
    const [x, y] = rim(n, [148, ICON + 60]);
    expect(x).toBe(96);
    expect(y).toBeCloseTo(ICON + 28.8);
    expect(rim(n, [48, ICON])).toEqual([48, ICON]);
  });
});

describe('the neighbours of the centre of a frame', () => {
  it('stand just far enough apart that no two boxes overlap', () => {
    const centres = { a: { x: 0, y: 0 }, b: { x: 10, y: 0 }, c: { x: 0, y: 10 } };
    const s = spread(centres, SIZE.card);
    expect(s).toBe((SIZE.card[0] + 16) / 10);
    expect(spread({ a: { x: 0, y: 0 } }, SIZE.card)).toBe(1);
  });
});

describe('the arrangement for a phone', () => {
  it('ranks by distance from the root, and a part it does not reach follows under it', () => {
    const { edges } = spec([], [['r', 'a'], ['b', 'r'], ['a', 'c'], ['x', 'y']]);
    expect(levels(['r', 'a', 'b', 'c', 'x', 'y'], edges, 'r')).toEqual([['r'], ['a', 'b'], ['c'], ['x'], ['y']]);
    expect(levels(['a'], [], undefined)).toEqual([['a']]);
  });

  it('reads free positions as rows', () => {
    expect(grid({ c: { x: 9, y: 0 }, b: { x: 0, y: 5 }, a: { x: 0, y: 1 }, d: { x: 5, y: 2 } })).toEqual([['a', 'c'], ['b', 'd']]);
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

  it('breaks a name at a space, a hyphen, a dot or a slash only, and shortens a part that is too long', () => {
    expect(partsOf('core.home.arp/a b-c', 96)).toEqual(['core.', 'home.', 'arp/', 'a ', 'b-', 'c']);
    const [cut, rest] = partsOf('BuildCacheBucketNearQuota now', 96);
    expect(cut).toMatch(/^BuildCache\w*… $/);
    expect(rest).toBe('now');
    expect(textWidth(cut.trimEnd())).toBeLessThanOrEqual(96);
    // a letter no table knows takes the most room
    expect(textWidth('\u6f22')).toBe(textWidth('W'));
    expect(['pi', 'blackbox probes', 'openttd-prismatic-bridge', 'core.home.arpa', 'Watchdog on pi', 'CacheUpstreamBreakerOpen'].map((n) => linesOf(n))).toEqual([1, 2, 3, 2, 2, 1]);
  });

  it('makes a node as tall as its name, as wide as the longest part of it, and a row of fewer for it', () => {
    const s = spec(['a', 'b', 'c']);
    s.nodes[0].label = 'one-two-three-four-five';
    const at = phone(s, [['a', 'b'], ['c']], 10);
    expect(at.nodes.a.h).toBe(SIZE.phone[1] + LINE * (linesOf(s.nodes[0].label) - 1));
    expect(at.nodes.b.h).toBe(SIZE.phone[1]);
    expect(at.nodes.c.y).toBe(at.nodes.a.y + at.nodes.a.h + 10);
    s.nodes[1].label = 'CacheUpstreamBreakerOpen';
    expect(boxes(s, 400).b.w).toBe(Math.ceil(textWidth('CacheUpstreamBreakerOpen')));
    const rows = phone(s, [['a', 'b', 'c']], 10);
    expect(rows.nodes.b.w).toBe(146);
    expect(new Set(Object.values(rows.nodes).map((b) => b.y)).size).toBe(2);
    expect(apart(rows)).toBe(true);
  });

  it('sets a shown label on its line, clear of icons, names and labels before it, or in the middle when no place is clear', () => {
    const edges = { p: [[0, 0], [0, 100]], q: [[0, 0], [0, 100]], r: [[348, 18], [348, 18]], s: [[168, 18], [328, 18]] };
    const n = { x: 300, y: 0, w: 96, h: 58 };
    expect(drawn(n)).toEqual([{ x: 328, y: 0, w: 40, h: 40 }, { x: 300, y: 40, w: 96, h: 18 }]);
    const spots = labelSpots(['q', 'p', 'r', 's'].map((id) => ({ id, label: 'wire' })), { nodes: { n }, edges });
    expect(spots.q).toEqual([0, 50]);
    expect(Math.abs(spots.p[1] - 50)).toBeGreaterThanOrEqual(18);
    // on an icon, and too short to leave it: beside the icon
    expect(spots.r).toEqual([348 + 20 + 6 + ('wire'.length * 6.5 + 8) / 2, 18]);
    // a name as wide as everything leaves no clear place
    const wide = { x: -1000, y: 0, w: 2000, h: 200 };
    expect(labelSpots([{ id: 'r', label: 'wire' }], { nodes: { wide }, edges: { r: [[0, 100], [0, 100]] } }).r).toEqual([0, 100]);
    expect(spots.s).toEqual([248, 18]);
    // two nodes too close for a label between them: it stands beside an icon, over no name
    const pair = { a: { x: 0, y: 0, w: 92, h: 56 }, b: { x: 0, y: 68, w: 92, h: 56 } };
    const [x, y] = labelSpots([{ id: 'ab', label: 'wire' }], { nodes: pair, edges: { ab: [[46, 18], [46, 86]] } }).ab;
    const half = ('wire'.length * 6.5 + 8) / 2;
    expect(x - half).toBe(46 + 20 + 6);
    expect(Object.values(pair).every((p) => y + 1 <= p.y + 40 || y - 17 >= p.y + p.h)).toBe(true);
  });
});

describe('the neighbourhood of an entity', () => {
  const at = (n, hubs = ['h']) => withStar(spec([...hubs, ...Array.from({ length: n }, (_, i) => `n${i}`)], Array.from({ length: n }, (_, i) => ['h', `n${i}`])), hubs).layouts.star;
  const rowsOf = ({ nodes }) => [...new Set(Object.values(nodes).map((b) => b.y))].sort((a, b) => a - b).map((y) => Object.keys(nodes).filter((id) => nodes[id].y === y).sort((a, b) => nodes[a].x - nodes[b].x));

  it('stands the node in the middle, a neighbour on either side and the rest above and below', () => {
    expect(rowsOf(at(0).wide)).toEqual([['h']]);
    expect(rowsOf(at(1).wide)).toEqual([['h', 'n0']]);
    expect(rowsOf(at(2).wide)).toEqual([['n1', 'h', 'n0']]);
    expect(rowsOf(at(6).wide)).toEqual([['n2', 'n3'], ['n1', 'h', 'n0'], ['n4', 'n5']]);
    // a link's two ends side by side, and under each other on a phone
    expect(rowsOf(at(2, ['h', 'k']).wide)).toEqual([['n0'], ['h', 'k'], ['n1']]);
    expect(rowsOf(at(2, ['h', 'k']).narrow)).toEqual([['h'], ['k'], ['n0', 'n1']]);
    expect(rowsOf(at(0).narrow)).toEqual([['h']]);
  });

  it('sets a crowd on shelves, one line for each kind of relation, round every node', () => {
    const ids = Array.from({ length: 30 }, (_, i) => `n${i}`);
    const s = spec(['h', ...ids], ids.map((id, i) => (i % 2 ? ['h', id] : [id, 'h'])));
    s.edges.forEach((e, i) => Object.assign(e, { kind: 'needs', directed: true, always: i < 2 }));
    for (const at of Object.values(withStar(s, ['h']).layouts.star)) {
      expect(through(s, at)).toEqual([]);
      expect(apart(at)).toBe(true);
      // what the hub needs and what needs it: two lines down the side, each edge along its own
      const trunk = (e) => (e.source === 'h' ? at.edges[e.id] : [...at.edges[e.id]].reverse())[1][0];
      const [into, out] = [0, 1].map((k) => new Set(s.edges.filter((_, i) => i % 2 === k).map(trunk)));
      expect([into.size, out.size]).toEqual([1, 1]);
      expect([...into][0]).not.toBe([...out][0]);
      // an arrow points at the icon it enters
      expect(at.edges['h-n1'].at(-1)[1]).toBe(at.nodes.n1.y);
      expect(at.edges['n0-h'][0][1]).toBe(at.nodes.n0.y);
    }
  });

  it('folds a crowd for a phone: one node for each kind of relation, and the neighbours of the one that is open', () => {
    const ids = Array.from({ length: 20 }, (_, i) => `n${i}`);
    const s = spec(['h', ...ids], ids.map((id, i) => (i % 2 ? ['h', id] : [id, 'h'])));
    s.edges.forEach((e, i) => Object.assign(e, { kind: i < 12 ? 'covers' : 'uses', always: !i }));
    s.nodes.forEach((n) => Object.assign(n, { href: `${n.id}.html` }));
    s.kinds = [{ id: 'covers', label: 'covers (12)' }, { id: 'uses', label: 'uses (8)' }];
    const star = withStar(s, ['h']);
    const shut = folded(star, 'h', '');
    expect(Object.keys(shut.layouts.star.narrow.nodes)).toEqual(['h', 'all covers', 'all uses']);
    expect(Object.keys(shut.layouts.star.narrow.edges)).toEqual(['to all covers', 'to all uses']);
    // Cytoscape keeps nodes and links in one space of ids, and drops a second of the same
    const every = [...shut.nodes, ...shut.edges].map((x) => x.id);
    expect(new Set(every).size).toBe(every.length);
    expect(shut.nodes.at(-1)).toMatchObject({ id: 'all uses', label: 'uses (8)', href: undefined });
    expect(shut.layouts.star.wide).toBe(star.layouts.star.wide);
    const open = folded(star, 'h', 'uses').layouts.star.narrow;
    expect(Object.keys(open.nodes)).toEqual(['h', ...ids.slice(12)]);
    expect(through({ edges: s.edges.slice(12) }, open)).toEqual([]);
  });

  it('gives the two ends of a link a side each, with the link between them', () => {
    const s = spec(['h', 'k', ...'abcde'], [['k', 'h'], ['h', 'a'], ['h', 'b'], ['k', 'c'], ['k', 'd'], ['e', 'k']]);
    const at = shelves(s, ['h', 'k'], { room: 312, beside: 4, most: 146 });
    expect(through(s, at)).toEqual([]);
    expect(at.edges['k-h']).toEqual([at.edges['k-h'][1], at.edges['k-h'][0]].reverse());
    expect(at.edges['k-h'][0][1]).toBe(at.nodes.k.y);
    expect(Math.max(...at.edges['h-a'].map((p) => p[0]))).toBeLessThan(Math.min(at.edges['k-c'][1][0], at.width));
    expect(at.edges['h-a'][1][0]).toBeLessThan(Math.min(...Object.values(at.nodes).map((n) => n.x)));
    expect(at.edges['k-c'][1][0]).toBeGreaterThan(Math.max(...Object.values(at.nodes).map((n) => n.x + n.w)));
    expect(shelves(spec(['h', 'k'], [['h', 'k']]), ['h', 'k'], { room: 312, beside: 4, most: 146 }).edges['h-k']).toHaveLength(2);
  });

  it('gives the neighbours that two kinds join to the hub a shelf that the line of each serves', () => {
    const s = spec(['hub', ...'abcdefgh']);
    s.edges = [...'abcde'].map((id) => ({ id: `n ${id}`, kind: 'needs', source: 'hub', target: id }))
      .concat([...'defgh'].map((id) => ({ id: `u ${id}`, kind: 'uses', source: 'hub', target: id })));
    for (const always of [false, true]) {
      s.edges.forEach((e) => Object.assign(e, { always, label: e.kind }));
      const at = shelves(s, ['hub'], { room: 312, beside: 4, most: 146 });
      const row = (id) => at.nodes[id].y;
      expect([row('a'), row('d'), row('f')].every((y, i, all) => !i || y > all[i - 1])).toBe(true);
      expect([row('e'), row('g')]).toEqual([row('d'), row('f')]);
      expect(apart(at)).toBe(true);
      expect(through(s, at)).toEqual([]);
      // beside each other into the icon, each from the trunk of its kind, its label on its own line
      for (const id of 'de') {
        const [n, u] = ['n', 'u'].map((k) => at.edges[`${k} ${id}`]);
        expect(u.at(-1)[0] - n.at(-1)[0]).toBe(6);
        expect(n[1][0]).not.toBe(u[1][0]);
        expect(at.spots[`n ${id}`][1] - at.spots[`u ${id}`][1]).toBe(18);
      }
    }
  });

  it('names the links drawn through a node that is not their end', () => {
    const s = spec(['a', 'b', 'c'], [['a', 'c'], ['a', 'b']]);
    const box = (y) => ({ x: 0, y, w: 96, h: 58 });
    const nodes = { a: box(0), b: box(100), c: box(200) };
    expect(through(s, { nodes, edges: { 'a-c': [[48, 58], [48, 200]], 'a-b': [[48, 58], [48, 100]] } })).toEqual([['a-c', 'b']]);
    // round it, beside its icon over its name, and along a side
    const round = (points) => through(s, { nodes, edges: { 'a-c': points, 'a-b': [[48, 58], [48, 100]] } });
    expect(round([[48, 58], [120, 58], [120, 200], [48, 200]])).toEqual([]);
    expect(round([[0, 60], [20, 130], [0, 135]])).toEqual([]);
    expect(round([[48, 58], [10, 160], [48, 200]])).toEqual([['a-c', 'b']]);
    // a card is its whole box
    expect(through(s, { nodes, shape: 'card', edges: { 'a-c': [[0, 60], [20, 130], [0, 135]], 'a-b': [[48, 58], [48, 100]] } })).toEqual([['a-c', 'b']]);
  });

  // every entity of the site, as its page draws it
  it('keeps every node apart, every label clear and every link round the other nodes, for every entity, at every width', () => {
    const index = entities(data, eco, readDocs(rootOf()));
    const over = (a, b) => a.x < b.x + b.w - 2 && b.x < a.x + a.w - 2 && a.y < b.y + b.h - 2 && b.y < a.y + a.h - 2;
    const wrong = [];
    let seen = 0;
    for (const e of index.values()) {
      const g = COMPOSE[e.kind]?.(e, data, index, eco).find((s) => s?.component === 'ego');
      if (!g) continue;
      seen += 1;
      const s = withStar(egoSpec(g, { look: (k) => KIND[k] }), g.nodes.filter((n) => n.center).map((n) => n.id));
      for (const [name, a] of Object.entries(s.layouts.star)) {
        const shown = s.edges.filter((x) => x.always);
        const spots = a.spots ?? labelSpots(shown, a);
        const labels = shown.map(({ id, label }) => { const w = label.length * 6.5 + 8; return { x: spots[id][0] - w / 2, y: spots[id][1] - 17, w, h: 18 }; });
        const things = Object.values(a.nodes).flatMap((n) => drawn(n, a.shape));
        if (!apart(a)) wrong.push(`${e.file} ${name}: nodes`);
        if (through(s, a).length) wrong.push(`${e.file} ${name}: links through ${through(s, a)[0]}`);
        if (a.width > (name === 'mid' ? MIDDLE : 1040)) wrong.push(`${e.file} ${name}: ${a.width} px wide`);
        if (labels.some((l, i) => things.some((t) => over(l, t)) || labels.slice(i + 1).some((m) => over(l, m)))) wrong.push(`${e.file} ${name}: labels`);
      }
    }
    expect(seen).toBeGreaterThan(100);
    expect(wrong).toEqual([]);
  });

  it('shows on a phone one node and only what it is linked to', () => {
    const s = spec(['a', 'b', 'c', 'd'], [['a', 'b'], ['c', 'a'], ['c', 'd']]);
    expect(rowsOf(around(s, 'a'))).toEqual([['a'], ['b', 'c']]);
    expect(Object.keys(around(s, 'a').edges)).toEqual(['a-b', 'c-a']);
    expect(rowsOf(around(s, 'd'))).toEqual([['d'], ['c']]);
    expect(rowsOf(around(spec(['a']), 'a'))).toEqual([['a']]);
    const many = spec(['hub', ...'abcdefghijkl'], [...'abcdefghijkl'].map((x) => [x, 'hub']));
    expect(through(many, around(many, 'hub'))).toEqual([]);
  });
});

describe('the label of a bent line', () => {
  // two lines that leave one node together and part after 30 px
  const edges = { a: [[0, 0], [0, 30], [100, 30], [100, 60]], b: [[0, 0], [0, 130]], far: [[300, 0], [300, 90], [0, 90]] };
  it('stands on the stretch it shares with no other, clear of cards, or where the arrangement put it', () => {
    const [x, y] = middleOf('a', edges);
    expect(y === 30 ? x > 0 : x === 100 && y > 30).toBe(true);
    expect(middleOf('b', edges)).toEqual([0, 65]);
    const shown = [{ id: 'a', label: 'wire' }, { id: 'far', label: 'wifi' }];
    const card = { x: x - 20, y: y - 10, w: 40, h: 20 };
    const spots = labelSpots(shown, { nodes: { card }, edges, shape: 'card', spots: { far: [7, 7] } });
    expect(spots.far).toEqual([7, 7]);
    expect(Math.abs(spots.a[0] - x) + Math.abs(spots.a[1] - y)).toBeGreaterThan(9);
  });
});

describe('rows in a wide box', () => {
  it('spreads a short row wider than a full one, all on one middle', () => {
    const { nodes } = wideRows(spec(['a', 'b', ...'123456789']), [['a', 'b'], [...'123456789']], 20);
    expect(nodes.b.x - nodes.a.x).toBe(300);
    expect(nodes[2].x - nodes[1].x).toBe(SIZE.phone[0] + 8);
    expect(nodes.a.x + nodes.b.x).toBe(nodes[1].x + nodes[9].x);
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
});
