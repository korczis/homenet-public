// Shell behaviour for every page: Flowbite components, theme, Mermaid diagrams, frames, and the
// page's own module, which receives the public data.
import { initFlowbite } from 'flowbite';
import mermaid from 'mermaid';
import { assertSchema } from '../lib/model.mjs';
import { initFrames, isDark } from './layer.mjs';
import { initSearch, initFreshness } from './search.mjs';

mermaid.initialize({ startOnLoad: false });

export async function loadJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}

function syncThemeIcons() {
  const dark = isDark();
  document.getElementById('theme-toggle-light-icon').classList.toggle('hidden', !dark);
  document.getElementById('theme-toggle-dark-icon').classList.toggle('hidden', dark);
}

function initTheme(onChange) {
  syncThemeIcons();
  document.getElementById('theme-toggle').addEventListener('click', () => {
    const dark = !isDark();
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('color-theme', dark ? 'dark' : 'light');
    syncThemeIcons();
    onChange();
  });
}

async function renderMermaid() {
  const blocks = [...document.querySelectorAll('pre[data-mermaid]')];
  for (const b of blocks) {
    if (!b.dataset.source) b.dataset.source = b.textContent;
    b.removeAttribute('data-processed');
    b.textContent = b.dataset.source;
  }
  mermaid.initialize({ startOnLoad: false, theme: isDark() ? 'dark' : 'default', securityLevel: 'strict' });
  await mermaid.run({ nodes: blocks });
  document.body.dataset.mermaid = String(blocks.length);
}

export async function boot() {
  initFlowbite();
  const page = document.body.dataset.page;
  const [data, eco] = await Promise.all([loadJson('data/homenet.json'), loadJson('data/ecosystem.json')]);
  assertSchema(data);
  const mod = await import(`./pages/${page}.mjs`);
  const view = await mod.init({ data, eco });
  initTheme(() => { renderMermaid(); view?.redraw?.(); });
  initSearch(() => loadJson('data/search.json'));
  initFreshness(async () => (await fetch('revision.txt', { cache: 'no-store' })).text());
  initFrames();
  await renderMermaid();
  document.body.dataset.ready = 'true';
}

boot().catch((e) => {
  document.body.dataset.ready = 'error';
  console.error(e);
});
