// The HTML5 Boilerplate files (src/lib/h5bp.mjs and the app routes that serve them): the web app
// manifest, the icons, humans.txt and security.txt, all derived from the data and the routes.
import { describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import * as h from '../../src/lib/h5bp.mjs';
import { readDocs } from '../../src/lib/docs-source.mjs';
import { entities, counts, KINDS } from '../../src/lib/routes.mjs';
import { PAGES } from '../../src/lib/site.mjs';
import { BASE_PATH, PAGES_URL } from '../../src/lib/deploy.mjs';

const read = (f) => JSON.parse(readFileSync(new URL(`../../../public/${f}`, import.meta.url), 'utf8'));
const data = read('homenet.json');
const eco = read('ecosystem.json');
const index = entities(data, eco, readDocs(new URL('../../..', import.meta.url).pathname));

describe('the web app manifest', () => {
  it('is scoped to the base path, coloured by the brand and counted from the data', () => {
    const m = h.manifest(data, index);
    expect([m.start_url, m.scope, m.id]).toEqual([`${BASE_PATH}/`, `${BASE_PATH}/`, `${BASE_PATH}/`]);
    expect(m.theme_color).toBe(h.BRAND);
    expect(m.description).toContain(`${data.hosts.length} machines`);
    expect(m.icons.map((i) => i.src)).toEqual(h.ICONS.icon.filter((i) => i.type === 'image/png').map((i) => i.url).concat(h.ICONS.apple.map((i) => i.url)));
  });

  it('offers the first story pages and the largest catalogues as shortcuts', () => {
    const m = h.manifest(data, index);
    const n = counts(index);
    const biggest = Math.max(...KINDS.map((k) => n[k.kind]));
    expect(m.shortcuts).toHaveLength(4);
    expect(m.shortcuts[0].url).toBe(`${BASE_PATH}/${PAGES[1].file}`);
    expect(m.shortcuts[2].description).toMatch(new RegExp(`^${biggest} pages`));
  });
});

describe('humans.txt and security.txt', () => {
  it('dates both by the data, never by the clock', () => {
    expect(h.lastUpdate(data)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(h.lastUpdate({ measured: null, consensus: [{ date: 'later' }] })).toBe(null);
    expect(h.lastUpdate({ measured: { measured_at: '2026-01-02' }, consensus: [{ date: '2026-03-04' }] })).toBe('2026-03-04');
    expect(h.lastUpdate({ hosts: [] })).toBe(null);
  });

  it('names the team, the reviewers, the tools and the components', () => {
    const t = h.humansTxt(data, index, { next: '16' });
    expect(t).toMatch(/^\/\* TEAM \*\//);
    expect(t).toContain('Components: next 16');
    expect(t).toContain(`Last update: ${h.lastUpdate(data)}`);
    for (const tool of Object.keys(data.measured.tools)) expect(t).toContain(`Measured with: ${tool}`);
    const bare = h.humansTxt({ ...data, measured: null, consensus: [], positioning: {} }, index);
    expect(bare).toContain('Reviewer: none published');
    expect(bare).toContain('Components: none');
    expect(bare).toContain('Last update: unknown');
  });

  it('writes an RFC 9116 file that expires a year after the data', () => {
    const s = h.securityTxt(data);
    expect(s).toMatch(/^Contact: https:\/\/github\.com\//);
    expect(s).toContain(`Canonical: ${PAGES_URL}.well-known/security.txt`);
    const year = Number(h.lastUpdate(data).slice(0, 4)) + 1;
    expect(s).toMatch(new RegExp(`^Expires: ${year}-\\d{2}-\\d{2}T00:00:00Z$`, 'm'));
    expect(h.securityTxt({})).toContain('Expires: 2027-01-01T00:00:00Z');
  });
});

describe('the files the build writes', () => {
  it('writes the manifest, the icons and both text files', async () => {
    const { writeH5bp, main, png } = await import('../../scripts/h5bp.mjs');
    const out = mkdtempSync(join(tmpdir(), 'h5bp-'));
    const written = await writeH5bp({ out });
    expect(written.sort()).toEqual(['.well-known/security.txt', 'apple-touch-icon.png', 'humans.txt', 'icon.png', 'icon.svg', 'manifest.webmanifest']);
    expect(JSON.parse(readFileSync(join(out, 'manifest.webmanifest'), 'utf8'))).toEqual(h.manifest(data, index));
    expect(readFileSync(join(out, 'icon.svg'), 'utf8')).toBe(h.iconSvg());
    expect(readFileSync(join(out, '.well-known/security.txt'), 'utf8')).toBe(h.securityTxt(data));
    expect(readFileSync(join(out, 'humans.txt'), 'utf8')).toContain('Components: next ');
    for (const [f, px] of [['icon.png', 512], ['apple-touch-icon.png', 180]]) {
      const b = readFileSync(join(out, f));
      expect(b.subarray(1, 4).toString(), f).toBe('PNG');
      expect(b.readUInt32BE(16), f).toBe(px);
    }
    expect((await png(32)).readUInt32BE(16)).toBe(32);
    const logs = [];
    expect(await main(['--out', out], { log: (m) => logs.push(m) })).toBe(0);
    expect(logs[0]).toMatch(/^h5bp: wrote /);
    const errs = [];
    expect(await main(['--out', join(out, 'icon.svg', 'x')], { err: (m) => errs.push(m) })).toBe(1);
    expect(errs[0]).toMatch(/^h5bp: /);
  });

  it('draws the mark as a next/og element in the brand colour', () => {
    const el = h.iconElement(100);
    expect(el.props.style.background).toBe(h.BRAND);
    expect(el.props.style.fontSize).toBe(70);
    expect(el.props.children).toBe(h.ICON_LETTER);
  });
});
