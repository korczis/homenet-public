import { describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { serve, TYPES } from '../../scripts/serve.mjs';
import * as s from '../../scripts/served.mjs';

describe('static server', () => {
  it('serves files under the base path', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'serve-'));
    writeFileSync(join(dir, 'index.html'), '<h1>hi</h1>');
    writeFileSync(join(dir, 'blob.bin'), 'x');
    mkdirSync(join(dir, 'sub'));
    writeFileSync(join(dir, 'sub', 'index.html'), 'sub');
    const server = await serve({ dir, port: 0, base: '/b/' });
    expect(server.keepAliveTimeout).toBeGreaterThan(600_000); // Node's 5 s reset a reused connection
    // the address it listens on: in a container `localhost` was the IPv6 loopback for the server and
    // the IPv4 one for fetch
    const { address, family, port } = server.address();
    const url = `http://${family === 'IPv6' ? `[${address}]` : address}:${port}`;
    try {
      const get = (p) => fetch(`${url}${p}`, { redirect: 'manual' });
      expect((await get('/elsewhere')).status).toBe(302);
      const home = await get('/b/');
      expect(home.headers.get('content-type')).toBe(TYPES['.html']);
      expect(await home.text()).toBe('<h1>hi</h1>');
      expect(await (await get('/b/sub/')).text()).toBe('sub');
      expect((await get('/b/blob.bin')).headers.get('content-type')).toBe('application/octet-stream');
      expect((await get('/b/missing.js')).status).toBe(404);
      expect((await get('/b/sub')).status).toBe(404);
      expect((await get('/b/..%2f..%2fetc%2fhosts')).status).toBe(403);
      // with a 404.html, an unknown address at any depth gets it, as on GitHub Pages
      writeFileSync(join(dir, '404.html'), '<h1>missing</h1>');
      const deep = await get('/b/a/b/c');
      expect(deep.status).toBe(404);
      expect(deep.headers.get('content-type')).toBe(TYPES['.html']);
      expect(await deep.text()).toBe('<h1>missing</h1>');
    } finally {
      server.close();
    }
  });
});

describe('production wait', () => {
  const text = (body, ok = true) => ({ ok, status: ok ? 200 : 404, text: async () => body });

  it('returns 0 once production serves the commit', async () => {
    const answers = [text('old\n'), text('abc\n')];
    const log = [];
    const code = await s.waitServed({ fetchImpl: async () => answers.shift(), url: 'https://x/', commit: 'abc', tries: 3, delay: 0, sleep: async () => {}, log: (m) => log.push(m) });
    expect(code).toBe(0);
    expect(log.at(-1)).toBe('served: abc after 2 tries');
  });

  it('returns 10 when behind and 12 when it cannot tell', async () => {
    const quiet = { url: 'https://x/', commit: 'abc', tries: 2, delay: 0, sleep: async () => {}, log: () => {} };
    expect(await s.waitServed({ ...quiet, fetchImpl: async () => text('old') })).toBe(10);
    expect(await s.waitServed({ ...quiet, fetchImpl: async () => text('', false) })).toBe(12);
    const real = await s.waitServed({ ...quiet, tries: 1, fetchImpl: async () => text('abc') });
    expect(real).toBe(0);
  });

  it('waits with a real timer by default', async () => {
    const answers = [text('old'), text('abc')];
    const code = await s.waitServed({ fetchImpl: async () => answers.shift(), url: 'https://x/', commit: 'abc', tries: 2, delay: 0.001, log: () => {} });
    expect(code).toBe(0);
  });

  it('main parses its arguments', async () => {
    const log = [];
    expect(await s.main([], { log: (m) => log.push(m) })).toBe(2);
    expect(log[0]).toMatch(/usage/);
    const code = await s.main(['--url', 'https://x/', '--commit', 'abc', '--tries', '1', '--delay', '0'], { fetchImpl: async () => text('abc'), log: () => {} });
    expect(code).toBe(0);
    expect(await s.main(['--url', 'https://x/', '--commit', 'abc'], { fetchImpl: async () => text('abc'), log: () => {} })).toBe(0);
  });
});
