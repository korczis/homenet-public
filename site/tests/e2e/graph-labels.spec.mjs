// Every graph as a reader sees it (the catalogues', the entity pages' and the large ones of the story
// pages), in a real browser at the width of a desktop, a laptop and a phone: each name at 12 px or more, whole, over no
// other, inside the box and under a round icon, and no label of a link over a node, a name or
// another label; and no link runs behind a node that is not its end, so each can be followed. The owner named names on top of each other a defect (rules.html, 2026-12-18), and
// the same day "same category" and "raised in" ran under the middle of a tool's graph on a phone.
// On a phone a catalogue's graph shows one entity and what it relates to: a tap, the Show select or
// the address picks another. tests/unit/graph-preset.test.mjs checks the same for every entity, on
// the positions alone.
import { test, expect, open, drawn, faults, behind, unpainted, clickNode, query, data, eco } from './fixtures.mjs';
import { CROWD, graphSpec } from '../../src/lib/graph-spec.mjs';
import { pipeline } from '../../src/lib/model.mjs';
import { readDocs } from '../../src/lib/docs-source.mjs';
import { COMPOSE, KIND, KINDS, RELATION_KINDS, entities, relationGraph } from '../../src/lib/routes.mjs';

// the index the site builds (src/data.ts), with the text of the documents: a term relates to those
// that mention it
const index = entities(data, eco, readDocs(new URL('../../..', import.meta.url).pathname));
const WIDTHS = [{ name: 'desktop', width: 1440, height: 900 }, { name: 'phone', width: 390, height: 844 }, { name: 'laptop', width: 1024, height: 768 }];
const ids = (page, id) => page.evaluate((g) => window.__graphs[g].nodes().sort(), id);
const near = (g, id) => [...new Set(g.edges.filter((e) => e.source === id || e.target === id).flatMap((e) => [e.source, e.target]))].sort();

const count = (page, id) => page.evaluate((g) => window.__graphs[g].edges().length, id);

// The graph `id` draws `links` links, each in ink and none behind a node, and its names are clear.
async function clear(page, id, links, what) {
  await expect.poll(() => faults(page, id), what).toEqual([]);
  expect(await count(page, id), what).toBe(links);
  expect(await behind(page, id), what).toEqual([]);
  await expect.poll(() => unpainted(page, id), what).toEqual([]);
}

for (const kind of RELATION_KINDS) {
  const g = relationGraph(data, index, kind);
  const linksOf = (id) => g.edges.filter((e) => e.source === id || e.target === id).length;
  const related = [...new Set(g.edges.flatMap((e) => [e.source, e.target]))].sort();

  test(`the ${kind} graph draws every related ${kind} on a desktop, each a link to its page`, async ({ page }) => {
    await page.setViewportSize(WIDTHS[0]);
    await open(page, KIND[kind].index);
    await drawn(page, 'relations');
    expect(await ids(page, 'relations')).toEqual(related);
    await clear(page, 'relations', g.edges.length, kind);
    const hrefs = await page.locator('#relations a[data-graph-node]').evaluateAll((els) => els.map((e) => [e.dataset.graphNode, e.getAttribute('href')]));
    expect(Object.fromEntries(hrefs)).toEqual(Object.fromEntries(g.nodes.filter((n) => related.includes(n.id)).map((n) => [n.id, n.href])));
    // pointing at one, or reaching it by key, lights its links and fades the rest
    const one = near(g, related.find((id) => near(g, id).length < related.length))[0];
    const node = page.locator(`#relations [data-graph-node="${one}"]`);
    const lit = () => page.evaluate(() => [window.__graphs.relations.marked('lit', 'edges').length, window.__graphs.relations.marked('dim', 'nodes')]);
    const own = [linksOf(one), related.filter((id) => !near(g, one).includes(id))];
    await node.hover();
    await expect.poll(lit).toEqual(own);
    await page.mouse.move(0, 0);
    await expect.poll(lit).toEqual([0, []]);
    await node.focus();
    await expect.poll(lit).toEqual(own);
    const alone = g.nodes.length - related.length;
    if (alone) await expect(page.locator('[data-alone]')).toHaveAttribute('data-alone', String(alone));
  });

  test(`the ${kind} graph draws every related ${kind} in a laptop's column too, as readable`, async ({ page }) => {
    await page.setViewportSize(WIDTHS[2]);
    await open(page, KIND[kind].index);
    await drawn(page, 'relations');
    expect(await ids(page, 'relations')).toEqual(related);
    await clear(page, 'relations', g.edges.length, kind);
  });

  test(`the ${kind} graph shows one ${kind} at a time on a phone, and a tap goes on to the next`, async ({ page }) => {
    await page.setViewportSize(WIDTHS[1]);
    await open(page, KIND[kind].index);
    await drawn(page, 'relations');
    const first = await page.locator('#relations [data-graph-one]').getAttribute('data-graph-one');
    expect(await ids(page, 'relations')).toEqual(near(g, first));
    await clear(page, 'relations', linksOf(first), first);
    const next = near(g, first).find((x) => x !== first);
    await clickNode(page, 'relations', next);
    await expect.poll(() => ids(page, 'relations')).toEqual(near(g, next));
    expect(query(page).get('of')).toBe(next);
    await clear(page, 'relations', linksOf(next), next);
    const last = related.at(-1);
    await page.locator('#relations-of').selectOption(last);
    await expect.poll(() => ids(page, 'relations')).toEqual(near(g, last));
    await page.locator('#relations [data-graph-one] a').click();
    await expect(page).toHaveURL(new RegExp(`${g.nodes.find((n) => n.id === last).href.replace('.', '\\.')}$`));
  });
}

// One page per kind whose graph is the neighbourhood around it, the one with the most neighbours,
// and the page whose labels ran under its middle. The unit test holds every entity's to the same.
const egoOf = (e) => COMPOSE[e.kind]?.(e, data, index, eco).find((s) => s?.component === 'ego');
const ALL = [...index.values()].map((e) => ({ e, ego: egoOf(e) })).filter((x) => x.ego);
const RINGS = [
  ...KINDS.flatMap((k) => ALL.filter((x) => x.e.kind === k.kind).sort((a, b) => b.ego.nodes.length - a.ego.nodes.length).slice(0, 1)),
  ...ALL.filter((x) => x.e.file === 'tool-prometheus-and-grafana.html'),
];

for (const w of WIDTHS) {
  test(`the graph around an entity names all it relates to, with every label clear, on a ${w.name}`, async ({ page }) => {
    test.slow();
    expect(RINGS.length).toBeGreaterThan(5);
    await page.setViewportSize(w);
    for (const { e, ego } of RINGS) {
      await open(page, e.file);
      await drawn(page, 'ego');
      const all = ego.nodes.map((n) => n.id).sort();
      if (w.name === 'phone' && ego.edges.length > CROWD) {
        // a crowd is folded: a node for each kind, and a tap on it shows what it stands for
        const kinds = [...new Set(ego.edges.map((x) => x.kind))];
        const hub = ego.nodes.find((n) => n.center).id;
        const shut = [hub, ...kinds.map((k) => `all ${k}`)].sort();
        expect(await ids(page, 'ego'), e.file).toEqual(shut);
        await clear(page, 'ego', kinds.length, e.file);
        const seen = new Set();
        for (const k of kinds) {
          await clickNode(page, 'ego', `all ${k}`);
          const of = [hub, ...ego.edges.filter((x) => x.kind === k).map((x) => (x.source === hub ? x.target : x.source))].sort();
          await expect.poll(() => ids(page, 'ego'), `${e.file} ${k}`).toEqual(of);
          expect(query(page).get('of')).toBe(k);
          await clear(page, 'ego', of.length - 1, `${e.file} ${k}`);
          of.forEach((n) => seen.add(n));
          await page.locator('#ego-of').selectOption('');
          await expect.poll(() => ids(page, 'ego'), e.file).toEqual(shut);
        }
        expect([...seen].sort(), e.file).toEqual(all);
        // a neighbour is a link to its page, not a choice
        await page.locator('#ego-of').selectOption(kinds[0]);
        const to = ego.nodes.find((n) => !n.center && n.kind && ego.edges.some((x) => x.kind === kinds[0] && [x.source, x.target].includes(n.id)));
        await clickNode(page, 'ego', to.id);
        await page.waitForURL(new RegExp(to.href.replace('.', '\\.')));
        await open(page, e.file);
        await drawn(page, 'ego');
      } else {
        expect(await ids(page, 'ego'), e.file).toEqual(all);
        await clear(page, 'ego', ego.edges.length, e.file);
      }
      // the text version says how each one relates, whether or not the drawing has room to
      const text = await page.locator('#ego [data-graph-text]').textContent();
      for (const x of ego.edges) expect(text, e.file).toContain(`${x.source} to ${x.target}: ${x.kind}`);
    }
  });
}

// The large graphs of the story pages. A tree, the pipeline and the ecosystem of a phone are routed:
// no line runs behind a node that is not its end, so each can be followed (owner's phone, 2026-12-18:
// "live" ran behind two parts of the pipeline). Rings, physics and, on a desktop, the frame of the
// ecosystem draw straight lines between places that mean something else (a distance, a pull, a side),
// so they are held to the names and the labels only.
const ALL_OF = { topology: graphSpec(data, { href: () => undefined }).nodes.map((n) => n.id), pipeline: pipeline(data).nodes.map((n) => n.id), 'eco-graph': eco.repos.map((r) => r.name) };
const LARGE = [
  { file: 'index.html', id: 'preview', routed: ['tree'] },
  { file: 'network.html', id: 'topology', routed: ['breadthfirst'], choose: true },
  { file: 'tooling.html', id: 'route', routed: ['tree'] },
  { file: 'observability.html', id: 'pipeline', routed: [undefined], choose: true },
  { file: 'ecosystem.html', id: 'eco-graph', routed: [], walks: true, choose: true },
];
for (const w of WIDTHS) {
  for (const { file, id, routed, choose, walks } of LARGE) {
    test(`${id}: every name at 12 px, every label clear and every routed line round the nodes, on a ${w.name}`, async ({ page }) => {
      test.slow();
      await page.setViewportSize(w);
      await open(page, file);
      await drawn(page, id);
      const layouts = page.locator(`[data-frame="${id}"]`).getByLabel('Layout');
      const values = await layouts.count() ? await layouts.locator('option').evaluateAll((os) => os.map((o) => o.value)) : [undefined];
      for (const v of values) {
        if (v) await layouts.selectOption(v);
        await expect.poll(() => faults(page, id), `${id} ${v}`).toEqual([]);
        if (!routed.includes(v) && !(walks && w.name === 'phone')) continue;
        await expect.poll(() => behind(page, id), `${id} ${v}`).toEqual([]);
        await expect.poll(() => unpainted(page, id), `${id} ${v}`).toEqual([]);
        // choosing a node writes on its links, each label in a free place, or goes on to the node
        for (const n of choose ? ALL_OF[id] : []) {
          if (walks) await page.locator(`#${id}-of`).selectOption(n);
          else await clickNode(page, id, n);
          if (walks) await expect.poll(() => count(page, id), n).toBe(eco.relations.filter((r) => [r.from, r.to].includes(n)).length);
          else await expect(page.locator(`#${id} [data-edge-label]`).first()).toBeVisible();
          await expect.poll(() => faults(page, id), `${id} ${v}, ${n} chosen`).toEqual([]);
          if (walks) expect(await behind(page, id), n).toEqual([]);
        }
      }
    });
  }
}
