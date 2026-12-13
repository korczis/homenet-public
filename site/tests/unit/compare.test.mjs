import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { positioning } from '../../src/lib/model.mjs';
import * as p from '../../src/lib/pages.mjs';
import { compareLines } from '../../scripts/readme.mjs';

const data = JSON.parse(readFileSync(new URL('../../../public/homenet.json', import.meta.url), 'utf8'));
const none = { ...data, positioning: {} };

describe('positioning', () => {
  it('derives categories and statuses from the export', () => {
    const c = positioning(data);
    expect(c.market.length).toBeGreaterThanOrEqual(10);
    expect(c.categories.reduce((n, k) => n + k.value, 0)).toBe(c.market.length);
    expect(c.statuses.reduce((n, k) => n + k.value, 0)).toBe(c.resolutions.length);
    expect(c.statement).toMatch(/not a product/);
  });

  it('is empty, not broken, without a positioning section', () => {
    expect(positioning({})).toEqual({ round: null, statement: '', market: [], categories: [], advantages: [], notClaims: [], resolutions: [], statuses: [] });
    expect(p.compare(none)).toContain('No positioning is published yet');
    expect(p.overview(none)).not.toContain('positioning-statement');
    expect(compareLines(none)).toEqual([]);
  });

  it('renders the page: one row per tool, a filter per category, every resolution', () => {
    const c = positioning(data);
    const html = p.compare(data);
    expect(html.match(/data-category="/g)).toHaveLength(c.market.length);
    for (const k of c.categories) expect(html).toContain(`<option value="${k.key}"`);
    for (const r of c.resolutions) expect(html).toContain(`<code>${r.id}</code>`);
    expect(p.overview(data)).toContain('id="positioning-statement"');
    const odd = { ...data, positioning: { ...data.positioning, resolutions: [{ id: 'R9-1', point: 'x', voices: 'v', status: 'weird', resolution: 'y' }] } };
    expect(p.compare(odd)).toContain('weird');
  });

  it('writes the README section with escaped pipes', () => {
    const odd = { ...data, positioning: { ...data.positioning, market: [{ tool: 'A | B', category: 'c', better: 'x', voices: ['Codex (GPT)'] }] } };
    const lines = compareLines(odd);
    expect(lines[0]).toBe('## How it compares');
    expect(lines).toContain('| A \\| B | c | x | Codex |');
  });
});
