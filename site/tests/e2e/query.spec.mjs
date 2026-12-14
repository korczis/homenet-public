// The query console (query.html) in a real browser: SQLite compiled to WebAssembly answers SQL
// over the published entity tables with no server; the answer matches what the same registry
// gives in Node; the query lives in the address; examples come from the tables; SQLite's own
// errors and refusals reach the reader; a bar opens its entity; a missing engine is reported.
import initSqlJs from 'sql.js';
import { test, expect, ready, save, open, reload, query, point, maximizeAndEscape, data, eco, docs } from './fixtures.mjs';
import { queryExamples, runQuery, tables } from '../../src/lib/registry.mjs';

const list = tables(data, eco, docs);
const examples = queryExamples(list);
const SQL = await initSqlJs();
const expected = (sql) => runQuery(SQL, list, sql);

const status = (page) => page.locator('[data-sql-status]');
const rows = (page) => page.locator('#query-result tbody tr');

test.describe('query console', () => {
  test('runs the default query on open: a table, a chart, and the tables it can ask', async ({ page }) => {
    await open(page, 'query.html');
    const first = expected(examples[1].sql);
    await expect(rows(page)).toHaveCount(first.total);
    await expect(status(page)).toHaveText(`${first.total} row${first.total === 1 ? '' : 's'}`);
    await expect.poll(() => page.evaluate(() => Boolean(window.__charts?.['query-chart']))).toBe(true);
    await expect(page.locator('#query-tables tbody tr')).toHaveCount(list.length);
    await expect(page.locator('[data-example]')).toHaveCount(examples.length);
    expect(query(page).has('sql')).toBe(false);
    await maximizeAndEscape(page, 'query-chart');
  });

  test('every example answers as the same registry answers in Node, and stays in the address', async ({ page }) => {
    test.setTimeout(90_000);
    await open(page, 'query.html');
    for (const x of examples) {
      await page.locator(`[data-example="${x.sql.replaceAll('"', '\\"')}"]`).click();
      const want = expected(x.sql);
      await expect(status(page)).toHaveText(`${want.total} row${want.total === 1 ? '' : 's'}`);
      await expect(rows(page)).toHaveCount(want.total);
      await expect(page.locator('#sql')).toHaveValue(x.sql);
      if (x.sql !== examples[1].sql) expect(query(page).get('sql')).toBe(x.sql);
    }
    const last = examples.at(-1).sql;
    await reload(page);
    await expect(page.locator('#sql')).toHaveValue(last);
    await expect(rows(page)).toHaveCount(expected(last).total);
  });

  test('a query in the address runs on open; Ctrl+Enter runs; errors and refusals are shown', async ({ page }) => {
    const sql = 'SELECT title FROM machines';
    await open(page, `query.html?sql=${encodeURIComponent(sql)}`);
    await expect(rows(page)).toHaveCount(data.hosts.length);
    await expect(page.locator('[data-no-chart]')).toBeVisible();
    await page.locator('#sql').fill('SELECT nope FROM machines');
    await page.locator('#sql').press('Control+Enter');
    await expect(page.locator('#sql-error')).toContainText('no such column: nope');
    await expect(rows(page)).toHaveCount(0);
    await page.locator('#sql').fill('DELETE FROM machines');
    await page.locator('#sql').press('Enter');
    await expect(page.locator('#sql-error')).toContainText('no such column');
    await page.locator('#sql-run').click();
    await expect(page.locator('#sql-error')).toHaveText('only one SELECT or WITH query is allowed');
    await page.locator('#sql').fill(`WITH n AS (SELECT 1 AS x) SELECT x FROM n`);
    await page.locator('#sql-run').click();
    await expect(page.locator('#sql-error')).toHaveCount(0);
    await expect(rows(page)).toHaveCount(1);
  });

  test('a NULL value is shown as (none) in the table and on its bar, never as an empty label', async ({ page }) => {
    const sql = "SELECT NULL AS name, 1 AS n UNION ALL SELECT 'core', 2";
    await open(page, `query.html?sql=${encodeURIComponent(sql)}`);
    await expect(rows(page)).toHaveCount(2);
    await expect(rows(page).first().locator('td').first()).toHaveText('(none)');
    await expect.poll(() => page.evaluate(() => Boolean(window.__charts?.['query-chart']))).toBe(true);
    const axis = await page.evaluate(() => window.__charts['query-chart'].getOption().yAxis[0].data);
    expect(axis).toEqual(['(none)', 'core']);
  });

  test('a bar of the chart opens the page of its row', async ({ page }) => {
    const sql = 'SELECT title, page, cost FROM links ORDER BY cost DESC';
    await open(page, `query.html?sql=${encodeURIComponent(sql)}`);
    const want = expected(sql);
    await expect(rows(page)).toHaveCount(want.total);
    await expect.poll(() => page.evaluate(() => Boolean(window.__charts?.['query-chart']))).toBe(true);
    await expect(rows(page).first().locator('a')).toHaveAttribute('href', want.rows[0][1]);
    const bar = await point(page, 'query-chart', { xAxisIndex: 0, yAxisIndex: 0 }, [want.rows[0][2] / 2, 0]);
    await save(page);
    await page.mouse.click(bar.x, bar.y);
    await page.waitForURL(new RegExp(`${want.rows[0][1].replace('.', '\\.')}$`));
    await ready(page);
  });

  test('a missing engine is reported, not hidden', async ({ page }) => {
    test.info().annotations.push({ type: 'expect-errors', description: 'the engine request is refused on purpose' });
    await page.route('**/vendor/sqljs/**', (r) => r.fulfill({ status: 404, body: '' }));
    await open(page, 'query.html');
    await expect(page.locator('#sql-error')).toHaveText('the SQLite engine (vendor/sqljs/) did not load');
  });
});
