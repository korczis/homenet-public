// The global search in the navbar: every page and every entity of the site, from the derived
// index data/search.json (loaded on first use). "/" or Ctrl/Cmd+K focuses it; arrows move;
// Enter opens; Escape closes.
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Every word of the query must appear in the title, kind or text; title hits rank first.
export function rank(items, query, limit = 12) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return items
    .map((it) => {
      const hay = `${it.t} ${it.k} ${it.x}`.toLowerCase();
      if (!words.every((w) => hay.includes(w))) return null;
      const title = it.t.toLowerCase();
      return { it, score: (title === words.join(' ') ? 0 : title.startsWith(words[0]) ? 1 : title.includes(words[0]) ? 2 : 3) };
    })
    .filter(Boolean)
    .sort((a, b) => a.score - b.score || a.it.t.localeCompare(b.it.t))
    .slice(0, limit)
    .map((r) => r.it);
}

export function initSearch(load) {
  const input = document.getElementById('site-search');
  const list = document.getElementById('search-results');
  const form = document.getElementById('site-search-form');
  let items = null;
  let active = -1;
  const close = () => {
    list.classList.add('hidden');
    input.setAttribute('aria-expanded', 'false');
    active = -1;
  };
  const mark = () => {
    [...list.children].forEach((li, i) => li.setAttribute('aria-selected', String(i === active)));
  };
  const render = (hits) => {
    list.innerHTML = hits.length
      ? hits.map((h, i) => `<li role="option" aria-selected="false" id="sr-${i}"><a href="${esc(h.h)}" class="block py-2 px-4 hover:bg-gray-100 aria-selected:bg-gray-100 dark:hover:bg-gray-600"><span class="text-sm font-medium text-gray-900 dark:text-white">${esc(h.t)}</span> <span class="ml-1 text-xs text-gray-500 dark:text-gray-400">${esc(h.k)}</span></a></li>`).join('')
      : '<li class="py-2 px-4 text-sm text-gray-500 dark:text-gray-400" data-no-hit>Nothing matches.</li>';
    list.classList.remove('hidden');
    input.setAttribute('aria-expanded', 'true');
    active = -1;
  };
  input.addEventListener('focus', async () => {
    items = items || await load();
  });
  input.addEventListener('input', async () => {
    items = items || await load();
    if (!input.value.trim()) return close();
    return render(rank(items, input.value));
  });
  input.addEventListener('keydown', (e) => {
    const opts = list.querySelectorAll('[role="option"]');
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length;
      mark();
    } else if (e.key === 'Escape') {
      close();
      input.blur();
    }
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const opts = list.querySelectorAll('[role="option"] a');
    const pick = opts[Math.max(active, 0)];
    if (pick) location.href = pick.getAttribute('href');
  });
  document.addEventListener('keydown', (e) => {
    const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName);
    if ((e.key === '/' && !typing) || (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey))) {
      e.preventDefault();
      input.focus();
    }
  });
  document.addEventListener('click', (e) => {
    if (!form.contains(e.target)) close();
  });
}

// Freshness: when the site is rebuilt while the page is open, say so and offer the new build.
export function initFreshness(fetchRevision) {
  const built = document.querySelector('[data-commit]').textContent.trim();
  const check = async () => {
    const live = (await fetchRevision()).trim();
    if (live && live !== built && !document.getElementById('fresh-banner')) {
      document.body.insertAdjacentHTML('beforeend', `<div id="fresh-banner" role="status" class="fixed bottom-4 right-4 z-50 flex gap-3 items-center p-4 text-sm text-primary-800 bg-primary-50 rounded-lg shadow dark:bg-gray-800 dark:text-primary-400">A newer build (<code>${esc(live.slice(0, 7))}</code>) is live. <a href="${esc(location.href)}" class="font-medium underline">Reload</a></div>`);
    }
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check();
  });
  setInterval(check, 120_000);
}
