import { describe, expect, it } from 'vitest';
import { cpSync, existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import * as m from '../../src/lib/model.mjs';
import { installFlow, observabilityFlow } from '../../src/lib/diagrams.mjs';
import { renderReadme } from '../../scripts/readme.mjs';

const data = JSON.parse(readFileSync(new URL('../../../public/homenet.json', import.meta.url), 'utf8'));
const eco = JSON.parse(readFileSync(new URL('../../../public/ecosystem.json', import.meta.url), 'utf8'));
const script = '#!/bin/sh\n# Step 1: join the tailnet\ntailscale up\n# step: owner enrols the machine\necho "done"\n';

describe('pipeline model', () => {
  const p = m.pipeline(data);

  it('derives the design from the data, or takes the exported graph as is', () => {
    expect(p.nodes.find((n) => n.id === 'prometheus').host).toBe(data.dns.resolvers[0]);
    expect(p.nodes.find((n) => n.id === 'watchdog').host).toBe(data.dns.resolvers[1]);
    const given = { nodes: [{ id: 'a' }], edges: [] };
    expect(m.pipeline({ ...data, monitoring: { ...data.monitoring, pipeline: given } })).toBe(given);
  });

  it('says who finds out when a part breaks', () => {
    expect(m.pipelineImpact(p, '').notifiedBy).toBe('nothing to report');
    expect(m.pipelineImpact(p, 'grafana')).toMatchObject({ notifiedBy: 'the alert pipeline', down: ['grafana'], silent: ['grafana'] });
    expect(m.pipelineImpact(p, 'prometheus').notifiedBy).toBe('the watchdog');
    expect(m.pipelineImpact(p, data.dns.resolvers[0]).silent).toContain('alertmanager');
    expect(m.pipelineImpact(p, 'ntfy').notifiedBy).toBe('nobody');
    expect(m.pipelineImpact(p, 'watchdog').notifiedBy).toBe('the alert pipeline');
    const unwatched = { ...p, edges: p.edges.filter((e) => e.from !== 'watchdog') };
    expect(m.pipelineImpact(unwatched, 'prometheus').notifiedBy).toBe('nobody');
  });

  it('lays the pipeline out in layers', () => {
    const pos = m.layered(p);
    expect(pos.agents.x).toBe(0);
    expect(pos.prometheus.x).toBeGreaterThan(pos.agents.x);
    expect(pos.phone.x).toBeGreaterThan(pos.ntfy.x);
    expect(observabilityFlow(data)).toContain('-.->|watches|');
    const others = Object.entries(pos).filter(([id]) => id !== 'watchdog').map(([, q]) => q.y);
    expect(pos.watchdog.y).toBeGreaterThan(Math.max(...others));
  });

  it('orders a layer by the nodes feeding it, so edges do not cross', () => {
    const toy = {
      nodes: ['a', 'b', 'c', 'd'].map((id) => ({ id })),
      edges: [{ from: 'a', to: 'd', kind: 'data' }, { from: 'b', to: 'c', kind: 'data' }],
    };
    const q = m.layered(toy);
    expect(q.a.y).toBeLessThan(q.b.y);
    expect(q.d.y).toBeLessThan(q.c.y);
  });
});

describe('installer', () => {
  it('reads steps from the script, or falls back to the design', () => {
    expect(m.installSteps(script, data)).toEqual([
      { title: 'join the tailnet', who: 'script' },
      { title: 'owner enrols the machine', who: 'owner' },
    ]);
    const design = m.installSteps(null, data);
    expect(design.length).toBe(4);
    expect(design[1].title).toContain(data.dns.zone);
    expect(m.installSteps('echo hi', data)).toEqual(design);
  });

  it('highlights shell', () => {
    const tokens = m.shellTokens('# c\nif [ "$X" ]; then echo ${Y} \'q\' a#b; fi');
    const of = (cls) => tokens.filter((t) => t.cls === cls).map((t) => t.text);
    expect(of('sh-comment')).toEqual(['# c']);
    expect(of('sh-keyword')).toEqual(['if', 'then']);
    expect(of('sh-string')).toEqual(['"$X"', "'q'"]);
    expect(of('sh-var')).toEqual(['${Y}']);
    expect(tokens.map((t) => t.text).join('')).toBe('# c\nif [ "$X" ]; then echo ${Y} \'q\' a#b; fi');
    expect(tokens.some((t, i) => i && t.cls === null && tokens[i - 1].cls === null)).toBe(false);
  });

  it('draws the steps and renders the page with and without a script', () => {
    const flow = installFlow(m.installSteps(script, data));
    expect(flow).toContain('S1[/"2. owner enrols the machine"/]');
    expect(flow).toContain('S0 --> S1');
    expect(installFlow([{ title: 'say "hi"', who: 'script' }])).toContain("say 'hi'");
  });

  it('names install.sh in the README when it exists', () => {
    expect(renderReadme(data, eco, [], script)).toContain('[`public/install.sh`](public/install.sh)');
    expect(renderReadme(data, eco, [], null)).toContain('not published yet');
  });

});
