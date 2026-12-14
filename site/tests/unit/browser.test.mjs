// The browser-only platform files (scripts/browser.mjs): the self-hosted SQLite engine and the
// offline service worker generated from the export's own file list.
import { describe, expect, it, vi } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import vm from 'node:vm';
import * as b from '../../scripts/browser.mjs';

const temp = () => mkdtempSync(join(tmpdir(), 'browser-'));

describe('engine', () => {
  it('copies the sql.js browser build into vendor/sqljs/', () => {
    const dir = temp();
    expect(b.vendor(dir)).toEqual(b.ENGINE.map((f) => `${b.VENDOR}/${f}`));
    for (const f of b.ENGINE) expect(statSync(join(dir, b.VENDOR, f)).size).toBeGreaterThan(1000);
  });

  it('runs as yarn runs it, and refuses another command', () => {
    const log = vi.fn();
    const err = vi.fn();
    expect(b.main(['vendor'], { log, err })).toBe(0);
    expect(log.mock.calls[0][0]).toContain('vendor/sqljs/sql-wasm-browser.wasm');
    expect(existsSync(join(b.SITE, 'public', b.VENDOR, b.ENGINE[1]))).toBe(true);
    expect(b.main([], { log, err })).toBe(2);
    expect(err).toHaveBeenCalledWith('usage: node scripts/browser.mjs vendor');
  });
});

describe('service worker', () => {
  function exported() {
    const out = temp();
    for (const f of ['index.html', '404.html', 'a.html', 'a.txt', 'a/__next.x.txt', '_next/static/c.js', '_next/static/c.js.map',
      'revision.txt', 'llms.txt', 'robots.txt', '.nojekyll', 'install.sh', 'api/x.json', 'sw.js', ...b.LAZY]) {
      mkdirSync(join(out, f, '..'), { recursive: true });
      writeFileSync(join(out, f), 'x');
    }
    return out;
  }

  it('precaches every page, chunk, data file and install.sh, but not the engine or what no browser asks for', () => {
    expect(b.precache(exported())).toEqual(['404.html', '_next/static/c.js', 'a.html', 'api/x.json', 'index.html', 'install.sh', 'llms.txt', 'revision.txt', 'robots.txt']);
    expect(b.LAZY).toEqual(['vendor/sqljs/sql-wasm-browser.js', 'vendor/sqljs/sql-wasm-browser.wasm']);
  });

  // The generated worker, run against fakes of the Cache Storage, the network and the clients.
  const SCOPE = 'https://x.test/base/';
  function worker(commit, { saveData = false, preload = true, fail = new Set(), store = new Map([['homenet-old', new Map()], ['other', new Map()]]) } = {}) {
    const out = exported();
    b.offline(out, commit);
    const text = readFileSync(join(out, 'sw.js'), 'utf8');
    const key = (r) => new URL(typeof r === 'string' ? r : r.url, SCOPE).href.split('?')[0];
    const net = { online: true, served: [], status: new Map() };
    const fetch = async (r) => {
      const url = key(r);
      net.served.push(url.slice(SCOPE.length));
      if (!net.online) throw new TypeError('offline');
      const status = net.status.get(url.slice(SCOPE.length)) || 200;
      const res = { ok: status < 300, status, body: `net ${url.slice(SCOPE.length)}`, clone: () => res };
      return res;
    };
    const open = async (name) => {
      if (!store.has(name)) store.set(name, new Map());
      const m = store.get(name);
      return {
        add: async (f) => {
          if (fail.has(f)) throw new TypeError(`${f}: HTTP 500`);
          m.set(key(f), { body: `pre ${f}` });
        },
        put: async (r, res) => { m.set(key(r), res); },
        match: async (r, opts) => {
          expect(opts?.ignoreSearch ?? true).toBe(true);
          return m.get(key(r));
        },
      };
    };
    const caches = { open, keys: async () => [...store.keys()], delete: async (k) => store.delete(k) };
    const handlers = {};
    const messages = [];
    const enable = vi.fn(async () => {});
    const self = {
      addEventListener: (t, h) => { handlers[t] = h; },
      skipWaiting: vi.fn(), navigator: saveData ? { connection: { saveData: true } } : {},
      clients: { claim: vi.fn(), matchAll: async () => [{ postMessage: (m) => messages.push(m) }] },
      registration: { scope: SCOPE, navigationPreload: preload ? { enable } : undefined },
    };
    const console = { warn: vi.fn() };
    vm.runInNewContext(text, { self, caches, fetch, console, URL });
    const wait = (t) => new Promise((ok) => handlers[t]({ waitUntil: (p) => p.then(ok) }));
    const respond = (req, preloaded) => new Promise((ok, fail) => {
      const later = [];
      let answered = false;
      handlers.fetch({
        request: { method: 'GET', mode: 'cors', ...req, url: req.url.includes('://') ? req.url : SCOPE + req.url },
        preloadResponse: Promise.resolve(preloaded),
        respondWith: (p) => { answered = true; p.then(ok, fail); },
        waitUntil: (p) => later.push(p),
      });
      if (!answered) ok('ignored');
      respond.later = later;
    });
    return { text, store, net, messages, enable, self, console, wait, respond, out };
  }

  it('installs with allSettled, reports what failed, and activates over the older build', async () => {
    const w = worker('c0ffee', { fail: new Set(['a.html']) });
    expect(w.text).toContain('const CACHE = "homenet-c0ffee";');
    await w.wait('install');
    const saved = [...w.store.get('homenet-c0ffee').keys()].map((k) => k.slice(SCOPE.length));
    expect(saved).toEqual(['', ...b.precache(w.out).filter((f) => f !== 'a.html')]);
    expect(w.messages).toEqual([{ type: 'precache', failed: ['a.html'], total: b.precache(w.out).length + 1 }]);
    expect(w.console.warn).toHaveBeenCalled();
    expect(w.self.skipWaiting).toHaveBeenCalled();
    await w.wait('activate');
    expect([...w.store.keys()]).toEqual(['other', 'homenet-c0ffee']);
    expect(w.enable).toHaveBeenCalled();
    expect(w.self.clients.claim).toHaveBeenCalled();
  });

  it('a second build replaces the first: a new cache name, the old cache deleted', async () => {
    const store = new Map();
    const first = worker('aaaaaaa', { store });
    await first.wait('install');
    await first.wait('activate');
    const second = worker('bbbbbbb', { store, preload: false });
    await second.wait('install');
    expect([...store.keys()]).toEqual(['homenet-aaaaaaa', 'homenet-bbbbbbb']);
    expect(second.messages).toEqual([]);
    await second.wait('activate');
    expect([...store.keys()]).toEqual(['homenet-bbbbbbb']);
  });

  it('on Save-Data precaches only the landing and the missing page', async () => {
    const w = worker('5a7e', { saveData: true });
    await w.wait('install');
    expect([...w.store.get('homenet-5a7e').keys()]).toEqual([SCOPE, `${SCOPE}404.html`]);
    await w.respond({ url: 'query.html', mode: 'navigate' });
    expect(w.respond.later).toEqual([]);
  });

  it('answers chunks cache first, pages network first, and falls back to 404.html only for a navigation', async () => {
    const w = worker('c0ffee');
    await w.wait('install');
    expect(await w.respond({ url: 'a.html', method: 'POST' })).toBe('ignored');
    expect(await w.respond({ url: 'https://elsewhere.test/a' })).toBe('ignored');
    // a hashed chunk comes from the cache, never the network
    w.net.served.length = 0;
    expect((await w.respond({ url: '_next/static/c.js' })).body).toBe('pre _next/static/c.js');
    expect(w.net.served).toEqual([]);
    // a chunk not yet saved is fetched once and saved
    expect((await w.respond({ url: '_next/static/new.js' })).body).toBe('net _next/static/new.js');
    expect((await w.respond({ url: '_next/static/new.js' })).body).toBe('net _next/static/new.js');
    expect(w.net.served).toEqual(['_next/static/new.js']);
    // a page: the network first (the navigation preload's answer when there is one), saved
    expect((await w.respond({ url: 'a.html', mode: 'navigate' })).body).toBe('net a.html');
    const preloaded = { ok: true, body: 'preloaded', clone: () => preloaded };
    expect((await w.respond({ url: 'index.html', mode: 'navigate' }, preloaded)).body).toBe('preloaded');
    // a failed answer is passed on and not saved
    w.net.status.set('gone.html', 404);
    expect((await w.respond({ url: 'gone.html', mode: 'navigate' })).status).toBe(404);
    expect(w.store.get('homenet-c0ffee').has(`${SCOPE}gone.html`)).toBe(false);
    // offline: the saved page (ignoring the query), 404.html for a navigation, an error otherwise
    w.net.online = false;
    expect((await w.respond({ url: 'a.html?x=1', mode: 'navigate' })).body).toBe('net a.html');
    expect((await w.respond({ url: 'nowhere.html', mode: 'navigate' })).body).toBe('pre 404.html');
    await expect(w.respond({ url: 'data/nowhere.json' })).rejects.toThrow('offline');
  });

  it('saves the engine on the console\'s first visit, then answers it from the cache', async () => {
    const w = worker('c0ffee');
    await w.wait('install');
    expect(w.store.get('homenet-c0ffee').has(`${SCOPE}${b.LAZY[1]}`)).toBe(false);
    await w.respond({ url: 'a.html', mode: 'navigate' });
    expect(w.respond.later).toEqual([]);
    await w.respond({ url: `${b.CONSOLE}?sql=x`, mode: 'navigate' });
    await Promise.all(w.respond.later);
    expect(w.store.get('homenet-c0ffee').has(`${SCOPE}${b.LAZY[1]}`)).toBe(true);
    await w.respond({ url: b.CONSOLE, mode: 'navigate' });
    await Promise.all(w.respond.later);
    w.net.online = false;
    expect((await w.respond({ url: b.LAZY[1] })).body).toBe(`pre ${b.LAZY[1]}`);
  });
});
