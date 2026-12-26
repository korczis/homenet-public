// The detailed pages of links, link kinds, roles and open ports in a real browser: each shows its
// derived sections (graphs mount, measured bars carry their date), and a linked end or member
// leads to its own page.
import { test, expect, open, drawn, data } from './fixtures.mjs';
import { file, slug } from '../../src/lib/routes.mjs';
import { linkId } from '../../src/lib/model.mjs';

const link = data.links.find((l) => l.from === 'switch-ap' && l.to === 'core');
const port = String(data.measured.hosts.find((h) => h.services.length).services[0].port);
const PAGES = [
  { kind: 'link', id: linkId(link), headings: ['Facts', 'Around its two ends', 'Without this link'], member: `a[data-entity="host:core"]`, chart: 'rtt' },
  { kind: 'kind', id: link.kind, headings: [`Every ${link.kind} link`, 'Every link kind, compared'], member: `[data-fact] a[data-entity], tbody a[data-entity^="link:"]`, graph: 'joins' },
  { kind: 'role', id: 'server', headings: ['Machines in this role', 'Services they run', 'Their links, by kind'], member: `tbody a[data-entity^="host:"]`, graph: 'role-links' },
  { kind: 'port', id: port, headings: ['Machines that answer on it', 'Blackbox probes and alert rules that touch it'], member: `tbody a[data-entity^="host:"]`, chart: 'rtt' },
];

test.describe('detailed network pages', () => {
  for (const p of PAGES) {
    test(`a ${p.kind} page shows its derived sections, its chart or graph, and leads on`, async ({ page }) => {
      await open(page, file(p.kind, p.id));
      // A section heading is bilingual (a `bit` "cs / en" string, src/lib/routes.mjs): match the
      // English half, whether the whole heading is English or ends with "/ English".
      for (const h of p.headings) await expect(page.getByRole('heading', { name: new RegExp(`(^|/ )${h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) })).toBeVisible();
      if (p.graph) await drawn(page, p.graph);
      else await expect.poll(() => page.evaluate((id) => Boolean(window.__charts?.[id]), p.chart)).toBe(true);
      if (p.chart === 'rtt') await expect(page.getByRole('heading', { name: new RegExp(`measured from ${data.measured.vantage} on ${data.measured.measured_at}$`) })).toBeVisible();
      const member = page.locator(p.member).first();
      const href = await member.getAttribute('href');
      await member.click();
      await expect(page).toHaveURL(new RegExp(`${href.replace(/[.?]/g, '\\$&')}$`));
      await expect(page.locator('h1')).toBeVisible();
      expect(href).not.toBe(file(p.kind, slug(p.id)));
    });
  }
});
