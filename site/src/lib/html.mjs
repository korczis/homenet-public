// Small HTML helpers adapted from the Flowbite Pro admin dashboard markup (shell, page header,
// cards, stat cards, badges, tables). Node only: the build renders every page with them.

export function esc(value) {
  return String(value).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export const ICONS = {
  overview: 'M10.707 2.293a1 1 0 00-1.414 0l-7 7a1 1 0 001.414 1.414L4 10.414V17a1 1 0 001 1h2a1 1 0 001-1v-2a1 1 0 011-1h2a1 1 0 011 1v2a1 1 0 001 1h2a1 1 0 001-1v-6.586l.293 .293a1 1 0 001.414-1.414l-7-7z',
  network: 'M2 5a2 2 0 012-2h12a2 2 0 012 2v2a2 2 0 01-2 2H4a2 2 0 01-2-2V5zm14 1a1 1 0 11-2 0 1 1 0 012 0zM2 13a2 2 0 012-2h12a2 2 0 012 2v2a2 2 0 01-2 2H4a2 2 0 01-2-2v-2zm14 1a1 1 0 11-2 0 1 1 0 012 0z',
  dns: 'M4.083 9h1.946c.089-1.546 .383-2.97 .837-4.118A6.004 6.004 0 004.083 9zM10 2a8 8 0 100 16 8 8 0 000-16zm0 2c-.076 0-.232 .032-.465 .262-.238 .234-.497 .623-.737 1.182-.389 .907-.673 2.142-.766 3.556h3.936c-.093-1.414-.377-2.649-.766-3.556-.24-.56-.5-.948-.737-1.182C10.232 4.032 10.076 4 10 4zm3.971 5c-.089-1.546-.383-2.97-.837-4.118A6.004 6.004 0 0115.917 9h-1.946zm-2.003 2H8.032c.093 1.414 .377 2.649 .766 3.556 .24 .56 .5 .948 .737 1.182 .233 .23 .389 .262 .465 .262 .076 0 .232-.032 .465-.262 .238-.234 .498-.623 .737-1.182 .389-.907 .673-2.142 .766-3.556zm1.166 4.118c.454-1.147 .748-2.572 .837-4.118h1.946a6.004 6.004 0 01-2.783 4.118zm-6.268 0C6.412 13.97 6.118 12.546 6.03 11H4.083a6.004 6.004 0 002.783 4.118z',
  observability: 'M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zM8 7a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zM14 4a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z',
  decisions: 'M9 2a1 1 0 000 2h2a1 1 0 100-2H9z M4 5a2 2 0 012-2 3 3 0 003 3h2a3 3 0 003-3 2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5zm9.707 5.707a1 1 0 00-1.414-1.414L9 12.586l-1.293-1.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z',
  tooling: 'M11.49 3.17c-.38-1.56-2.6-1.56-2.98 0a1.532 1.532 0 01-2.286 .948c-1.372-.836-2.942 .734-2.106 2.106 .54 .886 .061 2.042-.947 2.287-1.561 .379-1.561 2.6 0 2.978a1.532 1.532 0 01.947 2.287c-.836 1.372 .734 2.942 2.106 2.106a1.532 1.532 0 012.287 .947c.379 1.561 2.6 1.561 2.978 0a1.533 1.533 0 012.287-.947c1.372 .836 2.942-.734 2.106-2.106a1.533 1.533 0 01.947-2.287c1.561-.379 1.561-2.6 0-2.978a1.532 1.532 0 01-.947-2.287c.836-1.372-.734-2.942-2.106-2.106a1.532 1.532 0 01-2.287-.947zM10 13a3 3 0 100-6 3 3 0 000 6z',
  compare: 'M5 3a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2V5a2 2 0 00-2-2H5zM5 11a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2v-2a2 2 0 00-2-2H5zM11 5a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V5zM11 13a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z',
  ecosystem: 'M13 6a3 3 0 11-6 0 3 3 0 016 0zM18 8a2 2 0 11-4 0 2 2 0 014 0zM14 15a4 4 0 00-8 0v3h8v-3zM6 8a2 2 0 11-4 0 2 2 0 014 0zM16 18v-3a5.972 5.972 0 00-.75-2.906A3.005 3.005 0 0119 15v3h-3zM4.75 12.094A5.973 5.973 0 004 15v3H1v-3a3 3 0 013.75-2.906z',
  install: 'M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z',
  chevron: 'M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z',
  expand: 'M3 4a1 1 0 011-1h4a1 1 0 010 2H6.414l2.293 2.293a1 1 0 01-1.414 1.414L5 6.414V8a1 1 0 01-2 0V4zm9 1a1 1 0 110-2h4a1 1 0 011 1v4a1 1 0 11-2 0V6.414l-2.293 2.293a1 1 0 11-1.414-1.414L13.586 5H12zm-9 7a1 1 0 112 0v1.586l2.293-2.293a1 1 0 011.414 1.414L6.414 15H8a1 1 0 110 2H4a1 1 0 01-1-1v-4zm13-1a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 110-2h1.586l-2.293-2.293a1 1 0 011.414-1.414L15 13.586V12a1 1 0 011-1z',
  measured: 'M3 3a1 1 0 000 2v8a2 2 0 002 2h2.586l-1.293 1.293a1 1 0 101.414 1.414L10 15.414l2.293 2.293a1 1 0 001.414-1.414L12.414 15H15a2 2 0 002-2V5a1 1 0 100-2H3zm11.707 4.707a1 1 0 00-1.414-1.414L10 9.586 8.707 8.293a1 1 0 00-1.414 0l-2 2a1 1 0 101.414 1.414L8 10.414l1.293 1.293a1 1 0 001.414 0l4-4z',
  api: 'M12.316 3.051a1 1 0 01.633 1.265l-4 12a1 1 0 11-1.898-.632l4-12a1 1 0 011.265-.633zM5.707 6.293a1 1 0 010 1.414L3.414 10l2.293 2.293a1 1 0 11-1.414 1.414l-3-3a1 1 0 010-1.414l3-3a1 1 0 011.414 0zm8.586 0a1 1 0 011.414 0l3 3a1 1 0 010 1.414l-3 3a1 1 0 11-1.414-1.414L16.586 10l-2.293-2.293a1 1 0 010-1.414z',
  link: 'M11 3a1 1 0 100 2h2.586l-6.293 6.293a1 1 0 101.414 1.414L15 6.414V9a1 1 0 102 0V4a1 1 0 00-1-1h-5z M5 5a2 2 0 00-2 2v8a2 2 0 002 2h8a2 2 0 002-2v-3a1 1 0 10-2 0v3H5V7h3a1 1 0 000-2H5z',
};

export function icon(name, cls = 'w-6 h-6') {
  return `<svg class="${cls}" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="${ICONS[name]}"></path></svg>`;
}

export function card(body, { title = '', subtitle = '', id = '', cls = '' } = {}) {
  const head = title
    ? `<h3 class="mb-2 text-xl font-bold text-gray-900 dark:text-white">${esc(title)}</h3>${subtitle ? `<p class="mb-4 text-base font-normal text-gray-500 dark:text-gray-400">${subtitle}</p>` : ''}`
    : '';
  return `<div${id ? ` id="${id}"` : ''} class="p-4 bg-white rounded-lg shadow sm:p-6 xl:p-8 dark:bg-gray-800 ${cls}">${head}${body}</div>`;
}

export function stat(value, label, href = '', note = '') {
  const v = `<span class="text-2xl font-bold leading-none text-gray-900 sm:text-3xl dark:text-white tabular-nums" data-stat>${esc(value)}</span>`;
  const l = `<h3 class="text-base font-normal text-gray-500 dark:text-gray-400">${esc(label)}</h3>`;
  const n = note ? `<p class="mt-3 text-sm text-gray-500 dark:text-gray-400" data-stat-note>${note}</p>` : '';
  const inner = `<div class="flex items-center"><div class="flex-shrink-0">${v}${l}</div></div>${n}`;
  return href
    ? `<a href="${href}" class="block p-4 bg-white rounded-lg shadow sm:p-6 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700">${inner}</a>`
    : `<div class="p-4 bg-white rounded-lg shadow sm:p-6 dark:bg-gray-800">${inner}</div>`;
}

export function badge(text, tone = 'gray') {
  const tones = {
    gray: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300',
    primary: 'bg-primary-100 text-primary-800 dark:bg-primary-900 dark:text-primary-300',
    green: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
    red: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300',
    yellow: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300',
  };
  return `<span class="${tones[tone]} text-xs font-medium mr-2 px-2.5 py-0.5 rounded-md">${esc(text)}</span>`;
}

export function table(headers, rows, { id = '', rowAttrs = [] } = {}) {
  const th = headers.map((h) => `<th scope="col" class="p-4 text-xs font-medium tracking-wider text-left text-gray-500 uppercase dark:text-gray-400">${esc(h)}</th>`).join('');
  const tr = rows.map((cells, i) => `<tr${rowAttrs[i] ? ` ${rowAttrs[i]}` : ''} class="hover:bg-gray-100 dark:hover:bg-gray-700">${cells.map((c) => `<td class="p-4 text-sm font-normal text-gray-900 dark:text-white ${String(c).replace(/<[^>]*>/g, '').length > 48 ? 'min-w-[16rem] max-w-xl' : 'whitespace-nowrap'}">${c}</td>`).join('')}</tr>`).join('');
  return `<div class="overflow-x-auto rounded-lg"><table${id ? ` id="${id}"` : ''} class="min-w-full divide-y divide-gray-200 dark:divide-gray-600"><thead class="bg-gray-50 dark:bg-gray-700"><tr>${th}</tr></thead><tbody class="bg-white divide-y divide-gray-200 dark:bg-gray-800 dark:divide-gray-700">${tr}</tbody></table></div>`;
}

// A maximizable frame around one visual: toolbar with title, parameters slot and maximize.
export function frame(id, title, body, { controls = '', label = title, height = 'h-[28rem]' } = {}) {
  return `<section id="frame-${id}" data-frame="${id}" class="viz-frame p-4 bg-white rounded-lg shadow sm:p-6 dark:bg-gray-800">
  <div class="flex flex-wrap gap-3 justify-between items-center mb-4">
    <h3 class="text-xl font-bold leading-none text-gray-900 dark:text-white">${esc(title)}</h3>
    <div class="flex flex-wrap gap-2 items-center">${controls}
      <button type="button" data-maximize="${id}" aria-pressed="false" aria-label="Maximize ${esc(title)}" title="Maximize (Escape restores)" class="inline-flex items-center p-2 text-sm font-medium text-gray-500 rounded-lg hover:text-gray-900 hover:bg-gray-100 focus:ring-4 focus:ring-gray-200 dark:text-gray-400 dark:hover:text-white dark:hover:bg-gray-700 dark:focus:ring-gray-700">${icon('expand', 'w-5 h-5')}</button>
    </div>
  </div>
  <div id="${id}" role="img" aria-label="${esc(label)}" class="viz-box w-full ${height}">${body}</div>
</section>`;
}

export function select(id, label, options, { value = '' } = {}) {
  const opts = options.map((o) => {
    const [v, t] = Array.isArray(o) ? o : [o, o];
    return `<option value="${esc(v)}"${v === value ? ' selected' : ''}>${esc(t)}</option>`;
  }).join('');
  return `<label class="inline-flex gap-2 items-center text-sm text-gray-500 dark:text-gray-400">${esc(label)}<select id="${id}" class="bg-gray-50 border border-gray-300 text-gray-900 text-sm rounded-lg focus:ring-primary-500 focus:border-primary-500 block p-2 dark:bg-gray-700 dark:border-gray-600 dark:text-white">${opts}</select></label>`;
}

export function checkbox(name, value, text, checked = true) {
  return `<label class="inline-flex items-center text-sm font-medium text-gray-900 dark:text-gray-300"><input type="checkbox" name="${name}" value="${esc(value)}"${checked ? ' checked' : ''} class="w-4 h-4 mr-2 text-primary-600 bg-gray-100 rounded border-gray-300 focus:ring-primary-500 dark:focus:ring-primary-600 dark:ring-offset-gray-800 dark:bg-gray-700 dark:border-gray-600">${esc(text)}</label>`;
}

export function alert(body, tone = 'primary') {
  const tones = {
    primary: 'text-primary-800 bg-primary-50 dark:bg-gray-800 dark:text-primary-400',
    yellow: 'text-yellow-800 bg-yellow-50 dark:bg-gray-800 dark:text-yellow-300',
  };
  return `<div class="p-4 text-sm rounded-lg ${tones[tone]}" role="status">${body}</div>`;
}

// A small shell highlighter (comments, strings, variables, keywords) for the installer source.
const SH_KEYWORDS = new Set(['if', 'then', 'else', 'elif', 'fi', 'for', 'in', 'do', 'done', 'case', 'esac', 'while', 'until', 'function', 'return', 'exit', 'set', 'local', 'export', 'readonly']);
const SH_TOKEN = /(#[^\n]*)|("(?:\\.|[^"\\])*"|'[^']*')|(\$\{[^}]*\}|\$[A-Za-z_][A-Za-z0-9_]*|\$[0-9@#?$!*-])|([A-Za-z_][A-Za-z0-9_-]*)|([\s\S])/g;

export function highlightShell(src) {
  let out = '';
  for (const m of src.matchAll(SH_TOKEN)) {
    const [text, comment, string, variable, word] = m;
    if (comment && (m.index === 0 || /\s/.test(src[m.index - 1]))) out += `<span class="sh-comment">${esc(text)}</span>`;
    else if (string) out += `<span class="sh-string">${esc(text)}</span>`;
    else if (variable) out += `<span class="sh-var">${esc(text)}</span>`;
    else if (word && SH_KEYWORDS.has(word)) out += `<span class="sh-keyword">${esc(text)}</span>`;
    else out += esc(text);
  }
  return out;
}
