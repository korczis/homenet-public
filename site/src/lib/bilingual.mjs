// Is a built page bilingual (Czech and English)? Owner doctrine (2026-12-26): every
// product-facing surface is Czech and English. The Bi helper (components/ui/Bi.tsx) wraps each
// prose block in a `lang="cs"` span and a `lang="en"` span, and `bit` makes a "cs / en" string
// for headings and labels. This module reads a page's built HTML and decides whether its main
// content is bilingual: the two languages are present and roughly balanced, and no prose block
// was left in one language only.
//
// It is a tag-stream scan (like ia.mjs over the same export), not a DOM: the generated HTML is
// well formed. Text is measured in letters (Latin and the Czech accents), so numbers, short
// labels and punctuation do not sway the verdict. Three kinds of text do not count as a
// translation gap and are set aside:
//   - a "cs / en" bit string (a slash with a balanced half on each side), bilingual by itself;
//   - a heading (h1..h6), which carries a bit string;
//   - a data table, code, media, a figure's text alternative and the shell chrome, which are
//     derived or not prose (the skipped tags, and the graph's own sr-only text);
//   - a set-aside verbatim document — a governance or technical body quoted as it stands —
//     carried in a subtree marked `data-lang-aside`, which is English on purpose and not a gap.
// What remains, outside a `lang` span, is untagged prose. A long contiguous run of it is an
// untranslated block; many short runs that together dominate the page are a monolingual page.

// Tags whose subtree is never judged: the shell chrome, code, data tables, media and scripts.
const SKIP = new Set(['script', 'style', 'svg', 'table', 'code', 'pre', 'time', 'nav', 'noscript',
  'template', 'head', 'select', 'option', 'footer', 'header', 'figure']);
const HEADING = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);
// A new contiguous untagged run starts at a block boundary; inline tags inside a run do not break it.
const BLOCK = new Set(['p', 'div', 'section', 'article', 'main', 'aside', 'li', 'ul', 'ol', 'dl',
  'dt', 'dd', 'tr', 'td', 'th', 'figure', 'figcaption', 'blockquote', 'details', 'summary', 'label',
  'button', 'br', ...HEADING]);
const VOID = new Set(['br', 'img', 'input', 'hr', 'meta', 'link', 'source', 'area', 'base', 'col',
  'embed', 'param', 'track', 'wbr']);

// The thresholds the verdict reads.
export const MIN_PROSE = 60;        // letters of prose below which a page is not judged
export const RUN_MAX = 100;         // letters of one untagged run that make it an untranslated block
export const OTHER_MAX_FRAC = 0.6;  // at most this share of prose may be untagged (fragmented page)
export const BALANCE_MIN = 0.35;    // the smaller language is at least this share of the larger

// The inner HTML of the page's <main>, or the whole document when it has none.
export function mainContent(html) {
  const m = /<main\b[^>]*>([\s\S]*?)<\/main>/i.exec(html);
  return m ? m[1] : html;
}

// Letters only (Latin plus the Czech diacritics), so digits, spaces and punctuation do not count.
const LETTER = /[A-Za-zÀ-ÖØ-öø-ž]/g;
const letters = (s) => (s.match(LETTER) || []).length;

// A "cs / en" bit string: a slash with spaces, a substantial half on each side, the halves of
// comparable length (so an incidental slash inside one-language prose is not mistaken for one).
export function isBitString(text) {
  const i = text.indexOf(' / ');
  if (i < 0) return false;
  const a = letters(text.slice(0, i));
  const b = letters(text.slice(i + 3));
  return a >= 6 && b >= 6 && Math.min(a, b) >= 0.3 * Math.max(a, b);
}

// Walk the tag stream of a page's main content and measure its prose. `cs`/`en` are the letters
// inside a `lang` span; `other` the untagged letters that are prose (not a bit string); `maxRun`
// the longest contiguous untagged prose run. Text in a skipped subtree, a heading, or a bit
// string is set aside. `csSpans`/`enSpans` count the language spans.
export function scan(mainHtml) {
  const b = { cs: 0, en: 0, other: 0, maxRun: 0, csSpans: 0, enSpans: 0 };
  const stack = [{ skip: false, heading: false, lang: null }];
  let run = '';
  const flushRun = () => {
    if (run && !isBitString(run)) {
      const n = letters(run);
      b.other += n;
      if (n > b.maxRun) b.maxRun = n;
    }
    run = '';
  };
  const re = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
  let last = 0;
  let m;
  const onText = (text) => {
    const top = stack[stack.length - 1];
    if (top.skip || top.heading) return;
    if (top.lang === 'cs') b.cs += letters(text);
    else if (top.lang === 'en') b.en += letters(text);
    else run += text; // an untagged chunk extends the current run across inline tags
  };
  while ((m = re.exec(mainHtml))) {
    onText(mainHtml.slice(last, m.index));
    last = re.lastIndex;
    const [, closing, rawName, attrs] = m;
    const name = rawName.toLowerCase();
    if (BLOCK.has(name)) flushRun(); // a block boundary ends the untagged run
    if (closing) {
      if (!VOID.has(name) && stack.length > 1) stack.pop();
      continue;
    }
    const selfClose = /\/\s*$/.test(attrs) || VOID.has(name);
    const langM = /\blang\s*=\s*"(cs|en)"/i.exec(attrs);
    const lang = langM ? langM[1].toLowerCase() : null;
    if (lang === 'cs') b.csSpans += 1;
    if (lang === 'en') b.enSpans += 1;
    if (selfClose) continue;
    const parent = stack[stack.length - 1];
    // A subtree marked data-lang-aside is a verbatim document set aside, like a skipped tag.
    const aside = /\bdata-lang-aside\b/i.test(attrs);
    if (lang || aside) flushRun(); // entering a language span or an aside ends the untagged run
    stack.push({
      skip: parent.skip || SKIP.has(name) || aside,
      heading: parent.heading || HEADING.has(name),
      lang: lang || parent.lang,
    });
  }
  onText(mainHtml.slice(last));
  flushRun();
  return b;
}

// The bilingual verdict for one page's HTML, with the measured buckets and the reason it fails.
export function pageState(html) {
  const b = scan(mainContent(html));
  const prose = b.cs + b.en + b.other;
  if (prose < MIN_PROSE) return { complete: true, reason: 'little prose', ...b, prose };
  let reason = '';
  if (b.maxRun >= RUN_MAX) reason = `an untranslated block of ${b.maxRun} letters`;
  else if (b.cs === 0 || b.en === 0) reason = b.cs === 0 ? 'no Czech prose' : 'no English prose';
  else if (b.other > OTHER_MAX_FRAC * prose) {
    reason = `untagged prose ${Math.round((100 * b.other) / prose)}% over ${Math.round(100 * OTHER_MAX_FRAC)}%`;
  } else if (Math.min(b.cs, b.en) < BALANCE_MIN * Math.max(b.cs, b.en)) {
    reason = 'the two languages are not balanced';
  }
  return { complete: reason === '', reason, ...b, prose };
}

// The pages of `routes` whose built HTML in `read(file)` is not bilingual, as sorted file names.
// `read(file)` returns the file's HTML; a missing file throws, so the caller builds first.
export function monolingualPages(routes, read) {
  return routes
    .filter((r) => !pageState(read(r.file)).complete)
    .map((r) => r.file)
    .sort();
}
