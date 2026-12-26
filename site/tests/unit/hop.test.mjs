// The hop grade of every node (model.mjs hopRanks) and the hop-graded topology (graph-spec.mjs
// hopGraphSpec): the "grades by hop" view the Topology page is built on. Names here are the public
// pseudonyms public/homenet.json carries (no address ever appears).
import { describe, expect, it } from 'vitest';
import { hopRanks } from '../../src/lib/model.mjs';
import { hopGraphSpec } from '../../src/lib/graph-spec.mjs';
import { readData, rootOf } from '../../src/lib/source.mjs';

const { data } = readData(rootOf());
const href = (n) => `${n}.html`;

describe('hopRanks', () => {
  it('grades the real network from the internet edge inward', () => {
    const rank = hopRanks(data, 'internet');
    expect(rank.get('internet')).toBe(0);
    // the ISP box sits one hop from the internet.
    expect(rank.get('isp-gateway')).toBe(1);
    // every reached node has a grade, and the root's is the smallest.
    expect([...rank.values()].every((r) => r >= 0)).toBe(true);
    expect(Math.min(...rank.values())).toBe(0);
  });

  it('starts from any root', () => {
    const rank = hopRanks(data, 'core');
    expect(rank.get('core')).toBe(0);
    expect(rank.get('internet')).toBeGreaterThan(0);
  });

  it('leaves out what the root cannot reach', () => {
    const isolated = { ...data, links: data.links.filter((l) => l.from !== 'edge-ai' && l.to !== 'edge-ai') };
    const rank = hopRanks(isolated, 'internet');
    expect(rank.has('edge-ai')).toBe(false);
    expect(rank.get('internet')).toBe(0);
  });
});

describe('hopGraphSpec', () => {
  it('groups every node by its hop grade and keeps the tree layout', () => {
    const spec = hopGraphSpec(data, { href, root: 'internet' });
    expect(spec.key).toBe('groups');
    expect(spec.layout).toEqual({ kind: 'tree', root: 'internet' });
    // every group is a hop tier, and the edge tier is named for the internet.
    expect(spec.groups.every((g) => /^hop-\d+$/.test(g.id))).toBe(true);
    expect(spec.groups.find((g) => g.id === 'hop-0').label).toContain('internet');
    const edge = spec.nodes.find((n) => n.id === 'internet');
    expect(edge.group).toBe('hop-0');
    expect(edge.sub).toContain('internet');
    // the deepest tier is labelled as such.
    expect(spec.groups.some((g) => /deepest/.test(g.label))).toBe(true);
  });

  it('grades one hop in the singular', () => {
    const spec = hopGraphSpec(data, { href, root: 'internet' });
    expect(spec.groups.find((g) => g.id === 'hop-1').label).toBe('1 hop');
    expect(spec.nodes.find((n) => n.id === 'isp-gateway').group).toBe('hop-1');
  });

  it('draws a node the edge cannot reach in its own group', () => {
    const isolated = { ...data, links: data.links.filter((l) => l.from !== 'edge-ai' && l.to !== 'edge-ai') };
    const spec = hopGraphSpec(isolated, { href, root: 'internet' });
    const lost = spec.nodes.find((n) => n.id === 'edge-ai');
    expect(lost.group).toBe('unreached');
    expect(spec.groups.some((g) => g.id === 'unreached')).toBe(true);
  });
});
