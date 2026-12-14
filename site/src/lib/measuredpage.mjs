// The "Measured" page: what the core saw with nmap, traceroute and fping, composed from the same
// data-driven components as every entity page. Without a measured section it says so.
import { esc, card, alert, badge } from './html.mjs';
import { renderSections } from './components.mjs';
import { key, linkTo, vertexKind } from './routes.mjs';

const avg = (p) => (p && p.rtt_ms ? p.rtt_ms.avg : null);

export function measuredPage(data, index) {
  const m = data.measured;
  if (!m) return alert('Nothing measured is published yet: the export has no measured section.', 'yellow');
  const up = m.hosts.filter((h) => h.up);
  const ports = m.hosts.reduce((n, h) => n + h.services.length, 0);
  const href = (name) => (index.get(key(vertexKind(data, name), name)) || {}).file || null;
  const intro = card(`<p class="mb-4 text-base text-gray-500 dark:text-gray-400">On ${esc(m.measured_at)} the ${linkTo(index, 'host', m.vantage)} server measured every machine it could reach: <b>fping</b> for round-trip time and loss over the LAN and the tailnet, <b>traceroute</b> for the hops on the way, and <b>nmap</b> (TCP connect scan of the 200 most common ports) for what answers. It also read each fleet machine's kernel, OS, cores, memory, disk and load over SSH. Addresses never leave the private side: every hop is a machine's public name, or a numbered hop when it belongs to nobody here. Tools: ${Object.entries(m.tools).map(([t, v]) => `${esc(t)} ${esc(v)}`).join(', ')}.</p>`, { title: 'Measured, not remembered' });
  return [
    intro,
    renderSections([
      { component: 'stats', items: [
        { value: `${up.length} / ${m.hosts.length}`, label: 'machines answer' },
        { value: ports, label: 'open TCP ports' },
        { value: m.internet.hops.length, label: 'hops to the internet' },
        { value: m.hosts.filter((h) => h.system).length, label: 'machines described by uname' },
      ] },
      { component: 'bars', id: 'rtt', title: 'Round-trip time from the core', label: 'Bars of average round-trip time per machine over the LAN and the tailnet', unit: ' ms', series: ['LAN', 'tailnet'], items: m.hosts.filter((h) => h.name !== m.vantage).map((h) => ({ name: h.name, href: href(h.name), values: [avg(h.lan), avg(h.tailnet)] })) },
      { component: 'hops', id: 'internet-hops', title: 'The way out, hop by hop', label: 'Round-trip time per hop from the core to the internet', series: [{ name: 'internet', hops: [{ name: m.vantage, rtt_ms: 0 }, ...m.internet.hops].map((h) => ({ ...h, href: href(h.name) })) }] },
      { component: 'table', id: 'measured-hosts', title: 'Every machine, as measured', search: true, sort: true, headers: ['Machine', 'State', 'LAN ms', 'Tailnet ms', 'Open ports', 'System'], rows: m.hosts.map((h) => [linkTo(index, 'host', h.name), h.up ? badge('answers', 'green') : badge('silent', 'red'), avg(h.lan) === null ? '—' : String(avg(h.lan)), avg(h.tailnet) === null ? '—' : String(avg(h.tailnet)), String(h.services.length), h.system ? esc(h.system.os || h.system.machine || '—') : '—']), empty: 'None.' },
    ]),
  ].join('\n');
}
