// Decisions (decisions.html) in a real browser: the records as Markdown, the verdicts per round
// and the explorer of every ADR and consensus round, filtered and deep-linked.
import { test, expect, save, open, reload, query, point, maximizeAndEscape, toggleTheme, data } from './fixtures.mjs';

test.describe('decisions', () => {
  test('renders every ADR from Markdown and the verdict chart', async ({ page }) => {
    await open(page, 'decisions.html');
    await expect(page.locator('#decisions-md table tbody tr')).toHaveCount(data.adrs.length);
    // one line per consensus round, with its own count (the total is on the landing page)
    for (const c of data.consensus) {
      await expect(page.locator('#decisions-md')).toContainText(`Consensus round ${c.date}`);
      await expect(page.locator('#decisions-md')).toContainText(`${c.resolutions} numbered, binding resolutions`);
    }
    await expect(page.locator('#chart-verdicts canvas')).toHaveCount(1);
    await maximizeAndEscape(page, 'chart-verdicts');
    await toggleTheme(page);
    await toggleTheme(page);
  });

  test('every ADR and round reads inline, filtered and deep-linked', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const [first, second] = data.adrs;
    await open(page, `decisions.html?adr=${second.id}`);
    await expect(page.locator(`#adr-${second.id} button`)).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator(`#adr-${second.id}-body`)).toBeVisible();
    await expect(page.locator(`#adr-${first.id}-body`)).toBeHidden();
    expect(await page.evaluate((id) => document.getElementById(id).getBoundingClientRect().top, `adr-${second.id}`)).toBeLessThan(200);
    // open another ADR; the address follows
    await page.locator(`#adr-${first.id} button`).click();
    expect(query(page).get('adr')).toBe(first.id);
    await expect(page.locator(`#adr-${second.id}-body`)).toBeHidden();
    await page.locator(`#adr-${first.id} button`).click();
    expect(query(page).has('adr')).toBe(false);
    // the status filter
    const status = data.adrs[0].status;
    await page.locator('#adr-status').selectOption(status);
    await expect(page.locator('#adr-list > div:not([hidden])')).toHaveCount(data.adrs.filter((a) => a.status === status).length);
    expect(query(page).get('status')).toBe(status);
    // an ADR links to the rounds held, and one opens inline; its heading leads to its page
    await expect(page.locator(`#adr-${first.id} h4 a`)).toHaveAttribute('href', new RegExp(`adr-${first.id}\\.html$`));
    await page.locator(`#adr-${first.id} button`).click();
    await page.locator(`#adr-${first.id}-body`).getByRole('link', { name: 'round 1' }).click();
    await expect(page.locator('#round-1-body')).toBeVisible();
    expect(query(page).get('round')).toBe('1');
    const voices = page.locator('[data-voices="1"] tbody tr');
    const shown = page.locator('[data-voices="1"] tbody tr:not([hidden])');
    await expect(voices).toHaveCount(data.consensus[0].voices.length);
    // a verdict badge filters the voices, and again clears
    await page.locator('#round-1-body [data-bucket="approve"]').click();
    await expect(page.locator('#verdict')).toHaveValue('approve');
    const approve = await page.locator('[data-voices="1"] tbody tr[data-buckets~="approve"]').count();
    await expect(shown).toHaveCount(approve);
    await page.locator('#round-1-body [data-bucket="approve"]').click();
    await expect(page.locator('#verdict')).toHaveValue('');
    // a bar of the chart chooses its verdict and opens its round; the same bar clears it
    await page.locator('#round-1 button').first().click();
    expect(query(page).has('round')).toBe(false);
    const { si, y } = await page.evaluate(() => {
      const opt = window.__charts['chart-verdicts'].getOption();
      const si = opt.series.findIndex((x) => x.data[0].value > 0);
      return { si, y: opt.series.slice(0, si + 1).reduce((t, x) => t + x.data[0].value, 0) - 0.5 };
    });
    const bucket = await page.evaluate((i) => window.__charts['chart-verdicts'].getOption().series[i].name, si);
    const at = await point(page, 'chart-verdicts', { seriesIndex: si }, [0, y]);
    await page.mouse.click(at.x, at.y);
    await expect(page.locator('#verdict')).toHaveValue(bucket);
    await expect(page.locator('#round-1-body')).toBeVisible();
    await page.mouse.click(at.x, at.y);
    await expect(page.locator('#verdict')).toHaveValue('');
    // the select, a reload, and an address it does not know
    await page.locator('#verdict').selectOption('none');
    await reload(page);
    await expect(page.locator('#verdict')).toHaveValue('none');
    await expect(page.locator('#round-1-body')).toBeVisible();
    await open(page, 'decisions.html?round=1');
    expect(await page.evaluate(() => document.getElementById('round-1').getBoundingClientRect().top)).toBeLessThan(200);
    await open(page, 'decisions.html?adr=bogus&round=9&verdict=x&status=y');
    await expect(page.locator('#verdict')).toHaveValue('');
    await expect(page.locator('#adr-status')).toHaveValue('');
    await expect(page.locator('[data-record] [aria-expanded="true"]')).toHaveCount(0);
    // a record's own page
    await save(page);
    await page.locator(`#adr-${first.id} button`).click();
    await page.locator(`#adr-${first.id}-body`).getByRole('link', { name: "The record's page" }).click();
    await page.waitForURL(new RegExp(`adr-${first.id}\\.html$`));
  });
});
