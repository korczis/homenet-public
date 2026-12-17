// The HTML5 Boilerplate files of the site, derived from the data and the route layer, never typed:
// the web app manifest (name, description, colours, shortcuts to the story pages and the largest
// catalogues), the icon, humans.txt (who and what built it, the tools of the last measurement)
// and .well-known/security.txt (RFC 9116: where to report, until when the file is valid).
// scripts/h5bp.mjs writes them into the export after the build (the site has no route handlers
// and no route config: rule project.site-static-only); layout.tsx links them. Pure; runs in Node.
import { PALETTE } from './model.mjs';
import { REPO_URL, BASE_PATH } from './deploy.mjs';
import { KINDS, counts, file } from './routes.mjs';
import { canonical, siteUrl } from './links.mjs';
import { PAGES } from './site.mjs';

// The brand colour: the first colour of the validated palette (what the charts' first series
// and the navbar mark use), and the page background of each theme.
export const BRAND = PALETTE.light[0];
export const THEME = { light: '#ffffff', dark: '#111827' };

// The one sentence the manifest and humans.txt open with, counted from the data.
export function summary(data, index) {
  const n = counts(index);
  const total = Object.values(n).reduce((a, b) => a + b, 0);
  return `A home network written down as code: ${data.hosts.length} machines, ${n.service} services, `
    + `${n.alert} alert rules and ${total} pages, each derived from one inventory.`;
}

// The web app manifest. Shortcuts: the story pages a reader opens first, then the catalogues with
// the most entities (a phone shows four).
export function manifest(data, index) {
  const n = counts(index);
  const top = [...KINDS].sort((a, b) => n[b.kind] - n[a.kind] || a.index.localeCompare(b.index)).slice(0, 2);
  const story = PAGES.filter((p) => p.id !== 'overview').slice(0, 2);
  return {
    name: 'homenet',
    short_name: 'homenet',
    description: summary(data, index),
    id: `${BASE_PATH}/`,
    start_url: `${BASE_PATH}/`,
    scope: `${BASE_PATH}/`,
    display: 'standalone',
    lang: 'en',
    theme_color: BRAND,
    background_color: THEME.light,
    categories: ['developer', 'utilities', 'education'],
    icons: [
      { src: `${BASE_PATH}/icon.png`, sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: `${BASE_PATH}/apple-touch-icon.png`, sizes: '180x180', type: 'image/png', purpose: 'any' },
    ],
    shortcuts: [
      ...story.map((p) => ({ name: p.title, description: p.lead, url: `${BASE_PATH}/${p.file}` })),
      ...top.map((k) => ({ name: k.plural, description: `${n[k.kind]} pages. ${k.lead}`, url: `${BASE_PATH}/${k.index}` })),
    ],
  };
}

// The latest date the data carries (the measurement, an ADR, a consensus round): the site's
// "last update", so the file changes only when the data does.
export function lastUpdate(data) {
  const dates = [
    data.measured && data.measured.measured_at,
    ...(data.consensus || []).map((c) => c.date),
  ].filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d || ''));
  return dates.sort().pop() || null;
}

export function humansTxt(data, index, deps = {}) {
  const tools = data.measured ? Object.entries(data.measured.tools).map(([t, v]) => `${t} ${v}`) : [];
  const voices = [...new Set(((data.positioning || {}).market || []).flatMap((m) => m.voices))];
  const lines = [
    '/* TEAM */',
    '  Owner: korczis',
    `  Site: ${REPO_URL}`,
    '  Written with: Claude Code (Anthropic), supervised by Majordomus',
    '',
    '/* THANKS */',
    ...(voices.length ? voices.map((v) => `  Reviewer: ${v}`) : ['  Reviewer: none published']),
    ...tools.map((t) => `  Measured with: ${t}`),
    '',
    '/* SITE */',
    `  Last update: ${lastUpdate(data) || 'unknown'}`,
    '  Language: English',
    '  Doctype: HTML5',
    '  Standards: HTML5, schema.org JSON-LD, OpenGraph, WCAG 2.2 AA, RFC 9116',
    `  Components: ${Object.entries(deps).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}`,
    `  About: ${summary(data, index)}`,
    '',
  ];
  return lines.join('\n');
}

// RFC 9116. Expires is one year after the data's last update (the file must be renewed by a
// build within that year, which the deploy check notices as an expired file).
export function securityTxt(data) {
  const since = lastUpdate(data) || '2026-01-01';
  const expires = new Date(`${since}T00:00:00Z`);
  expires.setUTCFullYear(expires.getUTCFullYear() + 1);
  return [
    `Contact: ${REPO_URL}/security/advisories/new`,
    `Contact: ${REPO_URL}/issues`,
    `Expires: ${expires.toISOString().replace('.000Z', 'Z')}`,
    'Preferred-Languages: en, cs',
    `Canonical: ${siteUrl('.well-known/security.txt')}`,
    `Policy: ${canonical(file('doc', 'publishing'))}`,
    '',
  ].join('\n');
}

// The icon: the navbar's mark (a lowercase h on the brand colour, rounded), as an SVG string the
// icon routes render to PNG.
export const ICON_LETTER = 'h';

// The icon as SVG (the favicon of a modern browser): the same mark the PNGs draw.
export const iconSvg = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${BRAND}"/>`
  + `<text x="32" y="46" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="44" font-weight="700" fill="#fff">${ICON_LETTER}</text></svg>\n`;

// The mark as a next/og element (satori's plain-object form), drawn at `px` square.
export const iconElement = (px) => ({
  type: 'div',
  props: {
    style: { width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: BRAND, borderRadius: Math.round(px * 0.22), color: '#ffffff', fontSize: Math.round(px * 0.7), fontWeight: 700 },
    children: ICON_LETTER,
  },
});

// The files scripts/h5bp.mjs writes: text and SVG here, the PNGs as [px] for next/og to draw.
export function h5bpFiles(data, index, deps) {
  return {
    text: { 'manifest.webmanifest': `${JSON.stringify(manifest(data, index), null, 2)}\n`, 'icon.svg': iconSvg(), 'humans.txt': humansTxt(data, index, deps), '.well-known/security.txt': securityTxt(data) },
    png: { 'icon.png': 512, 'apple-touch-icon.png': 180 },
  };
}

// The icons every page links (layout.tsx), written by scripts/h5bp.mjs.
export const MANIFEST = `${BASE_PATH}/manifest.webmanifest`;
export const ICONS = {
  icon: [{ url: `${BASE_PATH}/icon.svg`, type: 'image/svg+xml' }, { url: `${BASE_PATH}/icon.png`, type: 'image/png', sizes: '512x512' }],
  apple: [{ url: `${BASE_PATH}/apple-touch-icon.png`, sizes: '180x180' }],
};
