#!/usr/bin/env node
// A minimal static server for the static export in out/ (tests and local preview). Serves under a base path so the
// site is tested at the same depth as on GitHub Pages (/homenet-public/).
//   node scripts/serve.mjs [--port 4173] [--dir out] [--base /homenet-public/]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE_PATH } from '../src/lib/deploy.mjs';

export const TYPES = {
  '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript', '.js': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml',
  '.map': 'application/json', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ico': 'image/x-icon', '.png': 'image/png',
  '.xml': 'application/xml', '.sh': 'text/plain; charset=utf-8',
};

export function handler(dir, base) {
  return async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (!url.pathname.startsWith(base)) {
      res.writeHead(302, { location: base });
      res.end();
      return;
    }
    let rel = decodeURIComponent(url.pathname.slice(base.length)) || 'index.html';
    if (rel.endsWith('/')) rel += 'index.html';
    const file = normalize(join(dir, rel));
    if (!file.startsWith(dir)) {
      res.writeHead(403);
      res.end();
      return;
    }
    try {
      if (!(await stat(file)).isFile()) throw new Error('not a file');
      res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
      res.end(await readFile(file));
    } catch {
      // As GitHub Pages does: an unknown address at any depth gets the site's 404.html.
      const page = await readFile(join(dir, '404.html')).catch(() => null);
      res.writeHead(404, { 'content-type': page ? TYPES['.html'] : 'text/plain' });
      res.end(page || 'not found');
    }
  };
}

export function serve({ dir, port, base }) {
  const server = createServer(handler(resolve(dir), base));
  // Node closes a connection idle for 5 s; a client that reuses it at that moment gets ECONNRESET,
  // and the walk over every page failed on it. It stays open for longer than any suite runs.
  server.keepAliveTimeout = 3_600_000;
  return new Promise((ok) => server.listen(port, 'localhost', () => ok(server)));
}

/* c8 ignore next 8 -- CLI entry; handler() is what the tests run */
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
  const port = Number(arg('--port', 4173));
  const base = arg('--base', `${BASE_PATH}/`);
  await serve({ dir: arg('--dir', 'out'), port, base });
  console.log(`serving on http://localhost:${port}${base}`);
}
