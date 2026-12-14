// The Mermaid sources the pages draw, derived from the data.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import * as d from '../../src/lib/diagrams.mjs';

const data = JSON.parse(readFileSync(new URL('../../../public/homenet.json', import.meta.url), 'utf8'));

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
  });
});
