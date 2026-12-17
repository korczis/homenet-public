// Docs (docs.html and docs-<slug>.html) in a real browser: the index derived from the public
// tree, the sidebar section, one rendered document with its anchors, table of contents, Mermaid
// diagram and rewritten links, and the search finding words inside the documents.
import { test, expect, open, save, toggleTheme } from './fixtures.mjs';
import { readDocs } from '../../src/lib/docs-source.mjs';

const docs = readDocs(new URL('../../..', import.meta.url).pathname);
const withDiagram = docs.find((d) => d.segments.some((s) => s.mermaid !== undefined));
const withToc = docs.find((d) => d.toc.length > 1);
const toGithub = docs.find((d) => d.segments.some((s) => (s.html || '').includes('/blob/main/')));
const withTerm = docs.find((d) => d.segments.some((s) => (s.html || '').includes('class="term-link"')));

test.describe('docs', () => {
  test('a glossary term links to its page at its first mention, with its definition on hover', async ({ page }) => {
    await open(page, withTerm.file);
    const term = page.locator('#doc-body a.term-link').first();
    const href = await term.getAttribute('href');
    expect(href).toMatch(/^term-[a-z0-9-]+\.html$/);
    await expect(term).toHaveAttribute('title', /\S/);
    await expect(term).toHaveCSS('text-decoration-style', 'dotted');
    await expect(page.locator('#doc-body h2 a.term-link, #doc-body h3 a.term-link')).toHaveCount(0);
    await term.click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
    await expect(page.locator('h1')).toBeVisible();
  });

  test('the index lists every document the public repository publishes', async ({ page }) => {
    await open(page, 'docs.html');
    await expect(page.locator('[id^="docs-table-"] tbody tr')).toHaveCount(docs.length);
    await expect(page.locator('[data-nav="docs"]')).toHaveAttribute('aria-current', 'page');
    await page.getByRole('button', { name: 'Every document' }).click();
    await expect(page.locator('[data-nav-doc]')).toHaveCount(docs.length);
    await save(page);
    await page.locator(`[data-nav-doc="${withToc.slug}"]`).click();
    await expect(page).toHaveURL(new RegExp(`${withToc.file}$`));
    await expect(page.locator('h1')).toContainText(withToc.title);
    await expect(page.locator(`[data-nav-doc="${withToc.slug}"]`)).toHaveAttribute('aria-current', 'page');
  });

  test('a document has anchored headings, a table of contents, its diagram and links that stay on the site', async ({ page }) => {
    await open(page, withDiagram.file);
    await expect(page.locator('#doc-body')).toHaveAttribute('data-doc', withDiagram.slug);
    await expect.poll(() => page.locator('#doc-body pre[data-mermaid] svg').count()).toBeGreaterThan(0);
    const [first] = withDiagram.toc;
    await page.locator('#doc-toc a').first().click();
    await expect(page).toHaveURL(new RegExp(`#${first.id}$`));
    await expect(page.locator(`#${first.id} a.doc-anchor`)).toHaveAttribute('href', `#${first.id}`);
    const internal = page.locator('#doc-body a[href^="docs-"]').first();
    const href = await internal.getAttribute('href');
    expect(docs.some((d) => href.startsWith(d.file))).toBe(true);
    await toggleTheme(page);
    await expect.poll(() => page.locator('#doc-body pre[data-mermaid] svg').count()).toBeGreaterThan(0);
    await toggleTheme(page);
    await save(page);
    await internal.click();
    await expect(page).toHaveURL(new RegExp(href.split('#')[0]));
    await open(page, toGithub.file);
    await expect(page.locator('#doc-body a[href*="github.com/korczis/homenet-public/blob/main/"]').first()).toBeAttached();
  });

  test('the search finds words inside the documents', async ({ page }) => {
    await open(page, 'index.html');
    const words = withDiagram.toc.at(-1).text;
    await page.locator('#site-search').fill(words);
    await expect(page.locator('#search-results li').first()).toBeVisible();
    await expect(page.locator(`#search-results a[href="${withDiagram.file}"]`)).toBeAttached();
  });
});
