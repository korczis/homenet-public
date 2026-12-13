// Mermaid sources derived from the public data. The site renders them with Mermaid in the
// browser; the README embeds the same text as native ```mermaid blocks.
import { linkKinds, KIND_TEXT, pipeline } from './model.mjs';

const ID = (name) => name.replace(/[^A-Za-z0-9]/g, '_');

// Topology flowchart: every link, labelled by kind; virtual nodes drawn as clouds.
export function topology(data) {
  const hosts = new Set(data.hosts.map((h) => h.name));
  const lines = ['flowchart LR'];
  const seen = new Set();
  for (const l of data.links) {
    for (const n of [l.from, l.to]) {
      if (seen.has(n)) continue;
      seen.add(n);
      lines.push(hosts.has(n) ? `  ${ID(n)}["${n}"]` : `  ${ID(n)}(("${n}"))`);
    }
  }
  const arrow = { wire: '---', 'slow-wire': '---', wifi: '-.-', tailnet: '-.-' };
  for (const l of data.links) {
    lines.push(`  ${ID(l.from)} ${arrow[l.kind] || '---'}|${l.kind}| ${ID(l.to)}`);
  }
  return lines.join('\n');
}

// Split-horizon DNS: one tailnet client and one LAN client ask the same name.
export function dnsSequence(data) {
  const [primary, secondary] = data.dns.resolvers;
  const tail = data.hosts.find((h) => h.attachment === 'tailnet') || data.hosts.find((h) => h.tailnet);
  const lan = data.hosts.find((h) => h.attachment !== 'tailnet' && h.role === 'workstation')
    || data.hosts.find((h) => h.attachment === 'lan');
  const target = data.hosts.find((h) => h.name === primary);
  const fqdn = `${target.name}.${data.dns.zone}`;
  return [
    'sequenceDiagram',
    `  participant T as ${tail.name} (tailnet)`,
    `  participant L as ${lan.name} (LAN)`,
    `  participant R as ${primary} (Unbound)`,
    secondary ? `  participant S as ${secondary} (Unbound, standby)` : null,
    `  participant U as upstream (${data.dns.upstream.join(', ')})`,
    `  T->>R: ${fqdn}? (Tailscale split DNS sends ${data.dns.zone} here)`,
    '  R-->>T: tailnet address (view "tailnet")',
    `  L->>R: ${fqdn}?`,
    '  R-->>L: LAN address (view "lan")',
    '  L->>R: example.org?',
    '  R->>U: forward over TLS',
    '  U-->>R: answer',
    '  R-->>L: answer (cached)',
    secondary ? `  Note over R,S: if ${primary} stops answering, clients fall back to ${secondary}` : null,
  ].filter(Boolean).join('\n');
}

// The monitoring pipeline, from the same graph the interactive view draws.
export function observabilityFlow(data) {
  const p = pipeline(data);
  const lines = ['flowchart LR'];
  for (const n of p.nodes) lines.push(`  ${ID(n.id)}["${n.label}<br/>${n.host}"]`);
  for (const e of p.edges) lines.push(`  ${ID(e.from)} ${e.kind === 'watch' ? '-.->' : '-->'}|${e.label}| ${ID(e.to)}`);
  return lines.join('\n');
}

export function reviewLoop() {
  return [
    'flowchart LR',
    '  ADR["ADR written"] --> R1["independent LLM reviews<br/>+ peer sessions"]',
    '  R1 --> RES["numbered, binding<br/>resolutions"]',
    '  RES --> REV["ADRs revised"]',
    '  REV --> R2{"round 2:<br/>APPROVE or BLOCKING"}',
    '  R2 -- BLOCKING --> REV',
    '  R2 -- APPROVE --> IMP["implement<br/>under Majordomus"]',
  ].join('\n');
}

export function toolingFlow() {
  return [
    'flowchart TB',
    '  O([owner]) -- "orders, decisions" --> M',
    '  subgraph M["Majordomus (.ai/)"]',
    '    R["rules, blocking"] --- G["gates: tests, gen-check, leak gate"]',
    '    T["task lifecycle: start, check, finish"] --- H["handover, decisions, mesh peers"]',
    '  end',
    '  I[("inventory (private)")] --> GEN["generators"]',
    '  GEN --> U["DNS configs"]',
    '  GEN --> D["README diagrams"]',
    '  GEN --> C["topology.csv"]',
    '  GEN --> PUB["public/homenet.json"]',
    '  C -- "MCP: import-csv, dijkstra" --> A["algoglyph"]',
    '  PUB --> SITE["this site + public README"]',
    '  M -. enforces .-> GEN',
  ].join('\n');
}

export function kindLegend(data) {
  return linkKinds(data).map((k) => `${k.kind} (${KIND_TEXT[k.kind] || k.kind}, cost ${k.cost})`);
}

// The installer's steps as a flow; owner steps drawn apart from the script's.
export function installFlow(steps) {
  const lines = ['flowchart TB'];
  steps.forEach((st, i) => {
    const label = st.title.replace(/"/g, "'").replace(/</g, '#lt;').replace(/>/g, '#gt;');
    lines.push(st.who === 'owner' ? `  S${i}[/"${i + 1}. ${label}"/]` : `  S${i}["${i + 1}. ${label}"]`);
    if (i) lines.push(`  S${i - 1} --> S${i}`);
  });
  return lines.join('\n');
}
