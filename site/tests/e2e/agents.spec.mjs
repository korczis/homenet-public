// The agents page (agents.html) and WebMCP in a real browser: the page lists every tool of the
// one registry (src/lib/registry.mjs TOOLS); its harness calls each tool in the browser and gets the
// answer the same registry gives in Node; errors reach the reader; the picked tool is in the
// address. Where navigator.modelContext exists (faked here in both shapes of the proposal),
// every page registers every tool with it, and a registered tool answers.
import initSqlJs from 'sql.js';
import { test, expect, open, reload, query, data, eco, docs } from './fixtures.mjs';
import { TOOLS, callTool } from '../../src/lib/api.mjs';

const SQL = await initSqlJs();
const output = (page) => page.locator('#harness-output');

test.describe('agents page', () => {
  test('lists every tool and answers each one in the page as the registry does in Node', async ({ page }) => {
    test.setTimeout(120_000);
    await open(page, 'agents.html');
    await expect(page.locator('#agent-tools tbody tr')).toHaveCount(TOOLS.length);
    await expect(page.locator('[data-webmcp-native]')).toContainText('absent');
    for (const t of TOOLS) {
      await page.locator('#harness-tool').selectOption(t.name);
      await expect(page.locator('[data-harness-description]')).toHaveText(t.description);
      const args = JSON.parse(await page.locator('#harness-args').inputValue());
      expect(args).toEqual(t.example(data, eco, docs));
      await page.locator('#harness-run').click();
      await expect(output(page)).toHaveAttribute('data-error', 'false');
      await expect(output(page)).not.toHaveText('Calling…');
      expect(JSON.parse(await output(page).textContent()), t.name).toEqual(callTool(data, t.name, args, { eco, docs, SQL }));
    }
    expect(query(page).get('tool')).toBe(TOOLS.at(-1).name);
  });

  test('bad JSON and a refused call are errors the reader sees; the tool comes from the address', async ({ page }) => {
    await open(page, 'agents.html?tool=get_host');
    await expect(page.locator('#harness-tool')).toHaveValue('get_host');
    await page.locator('#harness-args').fill('{nope');
    await page.locator('#harness-run').click();
    await expect(output(page)).toHaveAttribute('data-error', 'true');
    await expect(output(page)).toContainText('The arguments are not JSON');
    await page.locator('#harness-args').fill('{"name": "nope"}');
    await page.locator('#harness-run').click();
    await expect(output(page)).toContainText('unknown host nope');
    await page.locator('#harness-args').fill('');
    await page.locator('#harness-run').click();
    await expect(output(page)).toContainText('arguments: missing name');
    await page.locator('#harness-tool').selectOption(TOOLS[0].name);
    expect(query(page).has('tool')).toBe(false);
    await open(page, 'agents.html?tool=not-a-tool');
    await expect(page.locator('#harness-tool')).toHaveValue(TOOLS[0].name);
  });
});

test.describe('WebMCP', () => {
  test('registerTool: every page registers every tool, and a registered tool answers', async ({ page }) => {
    await page.addInitScript(() => {
      window.__registered = [];
      Object.defineProperty(Navigator.prototype, 'modelContext', {
        configurable: true, value: { registerTool: (t) => window.__registered.push(t) },
      });
    });
    await open(page, '');
    await page.waitForFunction(() => document.body.dataset.webmcp);
    expect(await page.evaluate(() => document.body.dataset.webmcp)).toBe(String(TOOLS.length));
    expect(await page.evaluate(() => window.__registered.map((t) => t.name))).toEqual(TOOLS.map((t) => t.name));
    const host = data.hosts[0].name;
    const answer = await page.evaluate((h) => window.__registered.find((t) => t.name === 'machines').execute({ id: h }), host);
    expect(answer.structuredContent.rows.map((r) => r.id)).toEqual([host]);
    const refused = await page.evaluate(() => window.__registered.find((t) => t.name === 'what_if').execute(undefined));
    expect(refused).toMatchObject({ isError: true });
    await open(page, 'agents.html');
    await expect(page.locator('[data-webmcp-native]')).toContainText('present');
    await reload(page);
    await page.waitForFunction(() => document.body.dataset.webmcp); // registered after the page is ready
    expect(await page.evaluate(() => window.__registered.length)).toBe(TOOLS.length);
  });

  test('provideContext: the tools are handed over in one call', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, 'modelContext', {
        configurable: true, value: { provideContext: (c) => { window.__provided = c.tools.map((t) => t.name); } },
      });
    });
    await open(page, 'network.html');
    await page.waitForFunction(() => document.body.dataset.webmcp);
    expect(await page.evaluate(() => window.__provided)).toEqual(TOOLS.map((t) => t.name));
  });
});
