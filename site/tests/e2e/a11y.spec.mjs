// Accessibility in a real browser, with axe-core against WCAG 2.2 A and AA, in the light and the
// dark theme: every story page (PAGES), every catalogue and the first entity page of every kind
// (KINDS and the entity index), all derived from the route layer, and the document with the most
// code blocks (each a sideways-scrolling region). A page is judged once it is
// hydrated and its charts, graphs and diagrams are drawn, so their labels and colours count.
import AxeBuilder from '@axe-core/playwright';
import { test, expect, open, data, eco, docs } from './fixtures.mjs';
import { PAGES } from '../../src/lib/site.mjs';
import { KINDS, entities } from '../../src/lib/routes.mjs';
import { readDocs } from '../../src/lib/docs-source.mjs';

const index = entities(data, eco, docs);
export const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const blocks = (d) => d.segments.reduce((n, s) => n + ((s.html || '').match(/<pre /g) || []).length, 0);
const mostCode = readDocs(new URL('../../..', import.meta.url).pathname).sort((a, b) => blocks(b) - blocks(a))[0];
export const FILES = [...new Set([
  ...PAGES.map((p) => p.file),
  ...KINDS.flatMap((k) => [k.index, ...[...index.values()].filter((e) => e.kind === k.kind).slice(0, 1).map((e) => e.file)]),
  mostCode.file,
])];

// Each violation as "rule: target (summary)", so a failure names what to fix.
const findings = (violations) => violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')} (${(n.failureSummary || '').split('\n')[1] || v.help})`.trim()));

for (const scheme of ['light', 'dark']) {
  test.describe(`axe, ${scheme} theme`, () => {
    test.describe.configure({ mode: 'parallel' });
    test.use({ colorScheme: scheme });
    for (const file of FILES) {
      test(file, async ({ page }) => {
        await open(page, file);
        await page.waitForLoadState('networkidle');
        await expect(page.locator('html')).toHaveClass(scheme === 'dark' ? /\bdark\b/ : /^(?!.*\bdark\b)/);
        const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
        expect(findings(violations)).toEqual([]);
      });
    }
  });
}
