// Measured (measured.html): what the core saw with nmap, traceroute and fping, composed from the
// same data-driven sections as every entity page. Without a measured section it says so.
import { key, linkTo, vertexKind } from '../../src/lib/routes.mjs';
import { entityFile } from '../../src/lib/links.mjs';
import type { Site } from '../../src/data';
import { Rich } from '../sections/Rich';
import { Sections } from '../sections/Sections';
import { Card, P } from '../ui/Card';
import { Note } from '../ui/Tone';
import { Bi, bit } from '../ui/Bi';

type Path = { rtt_ms?: { avg: number | null } | null } | null;
const avg = (p: Path) => (p && p.rtt_ms ? p.rtt_ms.avg : null);
const cell = (v: number | null) => (v === null ? '—' : String(v));

export function Measured({ site }: { site: Site }) {
  const { data, index } = site;
  const m = data.measured;
  if (!m) return <Note tone="yellow"><Bi cs="Zatím není publikováno žádné měření: export nemá sekci s měřením." en="Nothing measured is published yet: the export has no measured section." /></Note>;
  const hosts = m.hosts as { name: string; up: boolean; lan: Path; tailnet: Path; services: unknown[]; system: { os?: string; machine?: string } | null }[];
  const up = hosts.filter((h) => h.up);
  // A hop that belongs to nobody here (a numbered hop of the ISP) has no page.
  const href = (name: string) => (index.has(key(vertexKind(data, name), name)) ? entityFile(index, vertexKind(data, name), name) : null);
  const tools = Object.entries(m.tools).map(([t, v]) => `${t} ${v}`).join(', ');
  return (
    <>
      <Card title={bit('Měřeno, ne zapamatováno', 'Measured, not remembered')}>
        <P>
          <Bi
            cs={<>Dne {m.measured_at} server <Rich value={linkTo(index, 'host', m.vantage)} /> změřil každý stroj, na který dosáhl: <b>fping</b> pro dobu odezvy a ztrátovost přes LAN a tailnet, <b>traceroute</b> pro skoky po cestě a <b>nmap</b> (TCP connect sken 200 nejběžnějších portů) pro to, co odpovídá. Přes SSH také přečetl jádro, OS, počet jader, paměť, disk a zátěž každého stroje flotily. Adresy nikdy neopustí soukromou stranu: každý skok je veřejné jméno stroje, nebo očíslovaný skok, když zde nepatří nikomu. Nástroje: {tools}.</>}
            en={<>On {m.measured_at} the <Rich value={linkTo(index, 'host', m.vantage)} /> server measured every machine it could reach: <b>fping</b> for round-trip time and loss over the LAN and the tailnet, <b>traceroute</b> for the hops on the way, and <b>nmap</b> (TCP connect scan of the 200 most common ports) for what answers. It also read each fleet machine&apos;s kernel, OS, cores, memory, disk and load over SSH. Addresses never leave the private side: every hop is a machine&apos;s public name, or a numbered hop when it belongs to nobody here. Tools: {tools}.</>}
          />
        </P>
      </Card>
      <Sections specs={[
        { component: 'stats', items: [
          { value: `${up.length} / ${hosts.length}`, label: bit('strojů odpovídá', 'machines answer') },
          { value: hosts.reduce((n, h) => n + h.services.length, 0), label: bit('otevřených TCP portů', 'open TCP ports') },
          { value: m.internet.hops.length, label: bit('skoků k internetu', 'hops to the internet') },
          { value: hosts.filter((h) => h.system).length, label: bit('strojů popsaných uname', 'machines described by uname') },
        ] },
        { component: 'bars', id: 'rtt', title: bit('Doba odezvy od jádra', 'Round-trip time from the core'), label: 'Bars of average round-trip time per machine over the LAN and the tailnet', unit: ' ms', series: ['LAN', 'tailnet'], items: hosts.filter((h) => h.name !== m.vantage).map((h) => ({ name: h.name, href: href(h.name), values: [avg(h.lan), avg(h.tailnet)] })) },
        { component: 'hops', id: 'internet-hops', title: bit('Cesta ven, skok po skoku', 'The way out, hop by hop'), label: 'Round-trip time per hop from the core to the internet', series: [{ name: 'internet', hops: [{ name: m.vantage, rtt_ms: 0 }, ...m.internet.hops].map((h: { name: string }) => ({ ...h, href: href(h.name) })) }] },
        { component: 'table', id: 'measured-hosts', title: bit('Každý stroj, jak byl změřen', 'Every machine, as measured'), search: true, sort: true, headers: ['Machine', 'State', 'LAN ms', 'Tailnet ms', 'Open ports', 'System'], empty: 'None.', rows: hosts.map((h) => [
          linkTo(index, 'host', h.name), h.up ? { badge: 'answers', tone: 'green' } : { badge: 'silent', tone: 'red' },
          cell(avg(h.lan)), cell(avg(h.tailnet)), String(h.services.length), h.system ? h.system.os || h.system.machine || '—' : '—',
        ]) },
      ]} />
    </>
  );
}
