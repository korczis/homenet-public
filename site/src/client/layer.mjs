// The viz layer: one door to ECharts (ecInit), the validated palette, theme tokens, URL state,
// and maximizable frames. Every page module goes through it.
import * as echarts from 'echarts';
import { readState, writeState, PALETTE } from '../lib/model.mjs';

export { PALETTE };

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isDark = () => document.documentElement.classList.contains('dark');

export function theme() {
  const dark = isDark();
  return {
    dark,
    palette: dark ? PALETTE.dark : PALETTE.light,
    ink: dark ? '#f9fafb' : '#111827',
    muted: dark ? '#9ca3af' : '#6b7280',
    grid: dark ? '#374151' : '#e5e7eb',
    surface: dark ? '#1f2937' : '#ffffff',
  };
}

const charts = new Map();

// The only place that creates an ECharts instance.
export function ecInit(id) {
  const box = document.getElementById(id);
  if (!box || box.offsetWidth === 0) throw new Error(`chart box ${id} is hidden or missing`);
  charts.get(id)?.dispose();
  const chart = echarts.init(box, null, { renderer: 'canvas' });
  const set = chart.setOption.bind(chart);
  chart.setOption = (option, ...rest) => {
    const t = theme();
    const motion = reducedMotion()
      ? { animation: false }
      : { animationDuration: 850, animationEasing: 'cubicOut', animationDelay: (i) => Math.min(i * 14, 420), animationDurationUpdate: 380 };
    return set({
      color: t.palette,
      textStyle: { color: t.ink, fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif' },
      aria: { enabled: true, label: { description: box.getAttribute('aria-label') } },
      ...motion,
      ...option,
    }, ...rest);
  };
  new ResizeObserver(() => chart.resize()).observe(box);
  charts.set(id, chart);
  return chart;
}

export function axisStyle() {
  const t = theme();
  return {
    axisLine: { lineStyle: { color: t.grid } },
    axisLabel: { color: t.muted },
    splitLine: { lineStyle: { color: t.grid } },
  };
}

// URL state: each view merges its own keys into the address.
export function getState(defaults) {
  return readState(location.search, defaults);
}

export function setState(state, defaults) {
  const search = writeState(location.search, state, defaults);
  history.replaceState(null, '', `${location.pathname}${search}${location.hash}`);
}

export function checkedValues(name) {
  return [...document.querySelectorAll(`input[name="${name}"]`)].filter((i) => i.checked).map((i) => i.value);
}

export function setChecked(name, values) {
  for (const i of document.querySelectorAll(`input[name="${name}"]`)) i.checked = values.includes(i.value);
}

// Maximizable frames: ?max=<id> deep-links a maximized frame; Escape restores and returns focus.
const resizers = new Map();

export function onResize(id, fn) {
  resizers.set(id, fn);
}

export function maximize(id, on) {
  const section = document.querySelector(`[data-frame="${id}"]`);
  const button = section.querySelector('[data-maximize]');
  section.classList.toggle('viz-max', on);
  button.setAttribute('aria-pressed', String(on));
  document.getElementById('frame-backdrop').classList.toggle('hidden', !on);
  document.body.classList.toggle('overflow-hidden', on);
  // Everything but the path from <body> to the frame becomes inert while it is maximized.
  for (let node = section; node && node !== document.body; node = node.parentElement) {
    for (const sib of node.parentElement.children) {
      if (sib !== node && sib.id !== 'frame-backdrop' && sib.tagName !== 'SCRIPT') sib.toggleAttribute('inert', on);
    }
  }
  setState({ max: on ? id : '' }, { max: '' });
  button.focus();
  setTimeout(() => resizers.get(id)?.(), 30);
}

export function initFrames() {
  for (const button of document.querySelectorAll('[data-maximize]')) {
    button.addEventListener('click', () => {
      const id = button.dataset.maximize;
      maximize(id, button.getAttribute('aria-pressed') !== 'true');
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const open = document.querySelector('.viz-max');
    if (open) maximize(open.dataset.frame, false);
  });
  const { max } = getState({ max: '' });
  if (max && document.querySelector(`[data-frame="${max}"]`)) maximize(max, true);
}
