// DNS: a p5.js model of split-horizon answers. Parameters in the URL: client, target, down.
import p5 from 'p5';
import { dnsAnswer } from '../../lib/model.mjs';
import { getState, setState, checkedValues, setChecked, theme, reducedMotion, onResize } from '../layer.mjs';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function answerHtml(r, client) {
  if (!r.resolver) {
    return `<div class="p-4 text-sm rounded-lg text-red-800 bg-red-50 dark:bg-gray-800 dark:text-red-400" role="status" data-answer="none"><b>${esc(client)}</b> asks for <code>${esc(r.fqdn)}</code>: ${esc(r.answer)}.</div>`;
  }
  return `<div class="p-4 text-sm rounded-lg text-primary-800 bg-primary-50 dark:bg-gray-800 dark:text-primary-400" role="status" data-answer="${esc(r.view)}"><b>${esc(client)}</b> asks <b>${esc(r.resolver)}</b> for <code>${esc(r.fqdn)}</code>. The question arrives from the <b>${esc(r.view)}</b>, so the <b>${esc(r.view)}</b> view answers with ${esc(r.answer)}${r.via ? `, reached through the subnet router <b>${esc(r.via)}</b>` : ''}.</div>`;
}

export function init({ data }) {
  const names = data.hosts.map((h) => h.name);
  const defaults = {
    client: document.getElementById('dns-client').value,
    target: document.getElementById('dns-target').value,
    down: [],
  };
  const state = getState(defaults);
  if (!names.includes(state.client)) state.client = defaults.client;
  if (!names.includes(state.target)) state.target = defaults.target;
  state.down = state.down.filter((r) => data.dns.resolvers.includes(r));
  const clientSel = document.getElementById('dns-client');
  const targetSel = document.getElementById('dns-target');
  clientSel.value = state.client;
  targetSel.value = state.target;
  setChecked('down', state.down);
  const box = document.getElementById('dns-sim');
  const out = document.getElementById('dns-answer');
  let result = null;
  let t0 = 0;

  function update() {
    state.client = clientSel.value;
    state.target = targetSel.value;
    state.down = checkedValues('down');
    setState(state, defaults);
    result = dnsAnswer(data, state);
    out.innerHTML = answerHtml(result, state.client);
    box.dataset.view = result.view;
    box.dataset.resolver = result.resolver || '';
    t0 = sketch ? sketch.millis() : 0;
  }

  const sketch = new p5((s) => {
    s.setup = () => {
      s.createCanvas(box.clientWidth, box.clientHeight).parent(box);
      s.textFont('sans-serif');
    };
    s.draw = () => {
      if (!result) return;
      const t = theme();
      const [blue, orange, green, , , , , red] = t.palette;
      s.background(t.surface);
      const w = s.width;
      const h = s.height;
      const resolvers = data.dns.resolvers;
      const pos = {
        client: { x: w * 0.12, y: h * 0.5 },
        upstream: { x: w * 0.88, y: h * 0.5 },
      };
      resolvers.forEach((r, i) => { pos[r] = { x: w * 0.5, y: h * (0.3 + (0.4 * i) / Math.max(1, resolvers.length - 1)) }; });
      const node = (p, label, color, crossed) => {
        s.noStroke(); s.fill(color); s.circle(p.x, p.y, 44);
        s.fill(t.ink); s.textAlign(s.CENTER, s.TOP); s.textSize(13); s.text(label, p.x, p.y + 28);
        if (crossed) { s.stroke(red); s.strokeWeight(4); s.line(p.x - 18, p.y - 18, p.x + 18, p.y + 18); s.line(p.x + 18, p.y - 18, p.x - 18, p.y + 18); }
      };
      s.stroke(t.grid); s.strokeWeight(2);
      for (const r of resolvers) {
        s.line(pos.client.x, pos.client.y, pos[r].x, pos[r].y);
        s.line(pos[r].x, pos[r].y, pos.upstream.x, pos.upstream.y);
      }
      node(pos.client, `${state.client} (${result.view})`, result.view === 'tailnet' ? green : blue);
      for (const r of resolvers) node(pos[r], `${r} (Unbound)`, orange, state.down.includes(r));
      node(pos.upstream, `${data.dns.upstream.join(' / ')}`, t.muted);
      if (!result.resolver) return;
      const target = pos[result.resolver];
      const period = 2600;
      const phase = reducedMotion() ? 0.75 : ((s.millis() - t0) % period) / period;
      const going = phase < 0.5;
      const k = going ? phase * 2 : (phase - 0.5) * 2;
      const from = going ? pos.client : target;
      const to = going ? target : pos.client;
      const x = from.x + (to.x - from.x) * k;
      const y = from.y + (to.y - from.y) * k;
      s.noStroke(); s.fill(going ? t.muted : (result.view === 'tailnet' ? green : blue));
      s.circle(x, y, 16);
      s.fill(t.ink); s.textAlign(s.CENTER, s.BOTTOM); s.textSize(12);
      s.text(going ? `${result.fqdn}?` : result.answer, x, y - 12);
    };
  }, box);

  onResize('dns-sim', () => sketch.resizeCanvas(box.clientWidth, box.clientHeight));
  new ResizeObserver(() => sketch.resizeCanvas(box.clientWidth, box.clientHeight)).observe(box);
  for (const el of [clientSel, targetSel]) el.addEventListener('change', update);
  for (const el of document.querySelectorAll('input[name="down"]')) el.addEventListener('change', update);
  update();
  window.__p5 = sketch;
  return { redraw() {} };
}
