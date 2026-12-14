import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { positioning } from '../../src/lib/model.mjs';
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
    expect(positioning({})).toEqual({ round: null, date: null, statement: '', market: [], categories: [], advantages: [], notClaims: [], resolutions: [], statuses: [] });
    expect(compareLines(none)).toEqual([]);
  });

  it('writes the README section with escaped pipes', () => {
    const odd = { ...data, positioning: { ...data.positioning, market: [{ tool: 'A | B', category: 'c', better: 'x', voices: ['Codex (GPT)'] }] } };
    const lines = compareLines(odd);
    expect(lines[0]).toBe('## How it compares');
    expect(lines).toContain('| A \\| B | c | x | Codex |');
  });
});
