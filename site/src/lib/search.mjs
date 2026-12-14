// The ranking of the global search over data/search.json (routes.mjs searchIndex): every word of
// the query must appear in the title, kind or text; an exact title ranks first, then a title that
// starts with the first word, then one that contains it. Pure; runs in Node and the browser.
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
