// Mounts the interactive data-driven components that src/lib/components.mjs rendered: the ego
// graph (ECharts, through the layer's one door) and every searchable, sortable table.
import { ecInit, theme, onResize } from './layer.mjs';

const KIND_COST = { wire: 1, tailnet: 2, wifi: 5, 'slow-wire': 10 };

// The neighbourhood of one node: the centre in the middle, its neighbours on a ring, every
// node a link to its own page.
export function egoOption(props) {
  const t = theme();
  const ring = props.nodes.filter((n) => !n.center);
  const nodes = props.nodes.map((n) => {
    const i = ring.indexOf(n);
    const a = (2 * Math.PI * i) / Math.max(ring.length, 1) - Math.PI / 2;
    return {
      id: n.id, name: n.id, href: n.href, x: n.center ? 0 : Math.cos(a) * 100, y: n.center ? 0 : Math.sin(a) * 100,
      symbolSize: n.center ? 52 : 34, symbol: n.kind === 'node' ? 'diamond' : 'circle',
      itemStyle: { color: n.center ? t.palette[0] : t.palette[2], borderColor: t.surface, borderWidth: 2 },
      label: { show: true, color: t.ink, position: n.center ? 'inside' : 'bottom', fontWeight: n.center ? 'bold' : 'normal' },
    };
  });
  const links = props.edges.map((e) => ({
    source: e.source, target: e.target, value: e.kind,
    lineStyle: { color: t.muted, width: Math.max(1, 4 - Math.log2(KIND_COST[e.kind] || e.cost)), type: e.kind === 'tailnet' || e.kind === 'wifi' ? 'dashed' : 'solid', opacity: 0.8 },
    label: { show: true, formatter: e.kind, color: t.muted, fontSize: 11 },
  }));
  return {
    tooltip: { formatter: (p) => (p.dataType === 'edge' ? `${p.data.source} ↔ ${p.data.target}: ${p.data.value}` : `${p.data.name}: open its page`) },
    series: [{ type: 'graph', layout: 'none', roam: 'move', data: nodes, links, edgeLabel: { show: true }, emphasis: { focus: 'adjacency' }, cursor: 'pointer' }],
  };
}

// Round-trip time per hop: x is the hop, y the milliseconds; a hop with a page opens it.
export function hopsOption(props) {
  const t = theme();
  const longest = props.series.reduce((a, sr) => (sr.hops.length > a.length ? sr.hops : a), []);
  return {
    tooltip: { trigger: 'axis' },
    legend: { show: props.series.length > 1, textStyle: { color: t.muted } },
    grid: { left: 48, right: 24, top: 36, bottom: 64 },
    xAxis: { type: 'category', data: longest.map((h) => h.name), axisLabel: { color: t.muted, rotate: longest.length > 6 ? 35 : 0 }, axisLine: { lineStyle: { color: t.grid } } },
    yAxis: { type: 'value', name: 'ms', nameTextStyle: { color: t.muted }, axisLabel: { color: t.muted }, splitLine: { lineStyle: { color: t.grid } } },
    series: props.series.map((sr) => ({ name: sr.name, type: 'line', connectNulls: true, symbolSize: 10, cursor: 'pointer', data: sr.hops.map((h) => ({ value: h.rtt_ms, href: h.href })) })),
  };
}

export function barsOption(props) {
  const t = theme();
  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v) => (v === null || v === undefined ? 'no answer' : `${v}${props.unit}`) },
    legend: { show: props.series.length > 1, textStyle: { color: t.muted } },
    grid: { left: 8, right: 48, top: 36, bottom: 8, containLabel: true },
    xAxis: { type: 'value', axisLabel: { color: t.muted }, splitLine: { lineStyle: { color: t.grid } } },
    yAxis: { type: 'category', inverse: true, data: props.items.map((it) => it.name), axisLabel: { color: t.ink }, axisLine: { lineStyle: { color: t.grid } } },
    series: props.series.map((name, i) => ({ name, type: 'bar', cursor: 'pointer', barMaxWidth: 18, label: { show: true, position: 'right', color: t.ink, formatter: (p) => (p.value === null ? '' : `${p.value}${props.unit}`) }, data: props.items.map((it) => ({ value: it.values[i], href: it.href })) })),
  };
}

const OPTIONS = { ego: egoOption, hops: hopsOption, bars: barsOption };

function mountChart(box) {
  const props = JSON.parse(box.dataset.props);
  const option = OPTIONS[box.dataset.component];
  const draw = () => {
    const chart = ecInit(box.id);
    chart.setOption(option(props));
    chart.on('click', (p) => {
      const href = p.data && p.data.href;
      if (href) location.href = href;
    });
    window.__charts = { ...(window.__charts || {}), [box.id]: chart };
  };
  draw();
  onResize(box.id, () => window.__charts[box.id].resize());
  return draw;
}

// A table filtered by its search box and sorted by its header buttons (numbers numerically).
export function mountTable(table) {
  const body = table.tBodies[0];
  const rows = [...body.rows];
  const search = document.querySelector(`[data-table-search="${table.id}"]`);
  const count = document.querySelector(`[data-table-count="${table.id}"]`);
  if (search) {
    search.addEventListener('input', () => {
      const q = search.value.trim().toLowerCase();
      let shown = 0;
      for (const r of rows) {
        const hit = r.textContent.toLowerCase().includes(q);
        r.hidden = !hit;
        shown += hit ? 1 : 0;
      }
      count.textContent = `${shown} of ${rows.length}`;
    });
  }
  for (const b of table.querySelectorAll('[data-sort]')) {
    b.addEventListener('click', () => {
      const col = Number(b.dataset.sort);
      const dir = b.dataset.dir === 'asc' ? 'desc' : 'asc';
      for (const o of table.querySelectorAll('[data-sort]')) delete o.dataset.dir;
      b.dataset.dir = dir;
      const val = (r) => r.cells[col].textContent.trim();
      const sorted = [...body.rows].sort((x, y) => {
        const [a, c] = [val(x), val(y)];
        const n = Number(a) - Number(c);
        const cmp = Number.isNaN(n) ? a.localeCompare(c) : n;
        return dir === 'asc' ? cmp : -cmp;
      });
      body.append(...sorted);
    });
  }
}

export function mountComponents() {
  const redraws = [...document.querySelectorAll('[data-component]')].map(mountChart);
  for (const t of document.querySelectorAll('table[data-table]')) mountTable(t);
  return { redraw() { for (const r of redraws) r(); } };
}
