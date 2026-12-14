// Server rendering of the data-driven components an entity page is made of (src/lib/routes.mjs
// composes them). Static markup carries every fact, so a reader or a crawler without JavaScript
// sees it; the interactive components (ego, table) also carry their props for
// src/client/components.mjs, which mounts them. Markup follows the Flowbite Pro admin patterns.
import { esc, card, frame, stat } from './html.mjs';

const grid = (cls, items) => `<div class="grid grid-cols-1 gap-4 ${cls}">${items.join('')}</div>`;

function facts(spec) {
  const rows = spec.rows.map(([k, v]) => `<div class="py-3 sm:grid sm:grid-cols-3 sm:gap-4"><dt class="text-sm font-medium text-gray-500 dark:text-gray-400">${esc(k)}</dt><dd class="mt-1 text-sm text-gray-900 sm:col-span-2 sm:mt-0 dark:text-white" data-fact="${esc(k)}">${v}</dd></div>`).join('');
  return card(`<dl class="divide-y divide-gray-200 dark:divide-gray-700">${rows}</dl>`, { title: spec.title });
}

function stats(spec) {
  return grid('sm:grid-cols-2 xl:grid-cols-4', spec.items.map((s) => stat(s.value, s.label)));
}

function badges(spec) {
  const body = spec.items.length
    ? `<div class="flex flex-wrap gap-2">${spec.items.map((i) => `<span class="inline-flex items-center px-2.5 py-1 text-sm rounded-md bg-gray-100 dark:bg-gray-700">${i}</span>`).join('')}</div>`
    : `<p class="text-sm text-gray-500 dark:text-gray-400" data-empty>${esc(spec.empty)}</p>`;
  return card(body, { title: spec.title });
}

function actions(spec) {
  return card(`<div class="flex flex-wrap gap-3">${spec.items.map(([t, h]) => `<a href="${h}" data-action class="inline-flex items-center py-2 px-3 text-sm font-medium text-center text-gray-900 bg-white rounded-lg border border-gray-300 hover:bg-gray-100 focus:ring-4 focus:ring-primary-300 dark:bg-gray-800 dark:text-white dark:border-gray-600 dark:hover:bg-gray-700 dark:focus:ring-gray-700">${esc(t)}</a>`).join('')}</div>`, { title: spec.title });
}

// A Flowbite Pro table: optional search box and sortable headers, wired by the client.
export function dataTable(spec) {
  const id = spec.id || `t-${spec.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  if (!spec.rows.length) return card(`<p class="text-sm text-gray-500 dark:text-gray-400" data-empty>${esc(spec.empty)}</p>`, { title: spec.title, subtitle: spec.subtitle ? esc(spec.subtitle) : '' });
  const search = spec.search
    ? `<div class="flex flex-wrap gap-3 justify-between items-center mb-4"><label for="${id}-q" class="sr-only">Search</label><div class="relative w-full sm:w-80"><div class="flex absolute inset-y-0 left-0 items-center pl-3 pointer-events-none"><svg class="w-5 h-5 text-gray-500 dark:text-gray-400" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true"><path fill-rule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clip-rule="evenodd"></path></svg></div><input type="search" id="${id}-q" data-table-search="${id}" placeholder="Filter ${spec.rows.length} rows" class="bg-gray-50 border border-gray-300 text-gray-900 text-base rounded-lg focus:ring-primary-500 focus:border-primary-500 block w-full pl-10 p-2.5 dark:bg-gray-700 dark:border-gray-600 dark:placeholder-gray-400 dark:text-white"></div><span class="text-sm text-gray-500 dark:text-gray-400" data-table-count="${id}">${spec.rows.length} of ${spec.rows.length}</span></div>`
    : '';
  const th = spec.headers.map((h, i) => `<th scope="col" class="p-4 text-xs font-medium tracking-wider text-left text-gray-500 uppercase dark:text-gray-400">${spec.sort ? `<button type="button" data-sort="${i}" class="inline-flex gap-1 items-center uppercase hover:text-gray-900 dark:hover:text-white" aria-label="Sort by ${esc(h)}">${esc(h)}<svg class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 8l5-5 5 5H5zm0 4h10l-5 5-5-5z"></path></svg></button>` : esc(h)}</th>`).join('');
  const tr = spec.rows.map((cells) => `<tr class="hover:bg-gray-100 dark:hover:bg-gray-700">${cells.map((c) => `<td class="p-4 text-sm font-normal text-gray-900 dark:text-white ${String(c).replace(/<[^>]*>/g, '').length > 48 ? 'min-w-[16rem] max-w-xl' : 'whitespace-nowrap'}">${c}</td>`).join('')}</tr>`).join('');
  const table = `<div class="overflow-x-auto rounded-lg"><table id="${id}" data-table class="min-w-full divide-y divide-gray-200 dark:divide-gray-600"><thead class="bg-gray-50 dark:bg-gray-700"><tr>${th}</tr></thead><tbody class="bg-white divide-y divide-gray-200 dark:bg-gray-800 dark:divide-gray-700">${tr}</tbody></table></div>`;
  return card(`${search}${table}`, { title: spec.title || '', subtitle: spec.subtitle ? esc(spec.subtitle) : '' });
}

function ego(spec) {
  const list = `<ul class="sr-only">${spec.nodes.map((n) => `<li><a href="${n.href}">${esc(n.id)}</a></li>`).join('')}</ul>`;
  const props = esc(JSON.stringify({ nodes: spec.nodes, edges: spec.edges }));
  return frame('ego', spec.title, list, { label: spec.label, height: 'h-[24rem]' }).replace('class="viz-box', `data-component="ego" data-props="${props}" class="viz-box`);
}

// A hop chart: round-trip time per hop, one line per path; the static list carries the hops.
function hops(spec) {
  const list = spec.series.map((sr) => `<ol class="sr-only" aria-label="${esc(sr.name)}">${sr.hops.map((h) => `<li>${h.href ? `<a href="${h.href}">${esc(h.name)}</a>` : esc(h.name)}: ${h.rtt_ms === null ? 'no answer' : `${h.rtt_ms} ms`}</li>`).join('')}</ol>`).join('');
  const props = esc(JSON.stringify({ series: spec.series }));
  return frame(spec.id, spec.title, list, { label: spec.label, height: 'h-80' }).replace('class="viz-box', `data-component="hops" data-props="${props}" class="viz-box`);
}

// Horizontal bars, each a link to its entity: one bar per item, one series per measure.
function bars(spec) {
  const list = `<ul class="sr-only">${spec.items.map((it) => `<li><a href="${it.href}">${esc(it.name)}</a>: ${spec.series.map((sr, i) => `${esc(sr)} ${it.values[i] === null ? 'none' : it.values[i]}`).join(', ')}</li>`).join('')}</ul>`;
  const props = esc(JSON.stringify({ items: spec.items, series: spec.series, unit: spec.unit }));
  return frame(spec.id, spec.title, list, { label: spec.label, height: spec.height || 'h-96' }).replace('class="viz-box', `data-component="bars" data-props="${props}" class="viz-box`);
}

export const RENDER = { facts, stats, badges, actions, table: dataTable, ego, hops, bars };

export function renderSections(sections) {
  return sections.map((s) => RENDER[s.component](s)).join('\n');
}
