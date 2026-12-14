// The in-browser SQL engine: sql.js (SQLite compiled to WebAssembly), self-hosted in the export
// under vendor/sqljs/ (copied there by scripts/browser.mjs, never fetched from a CDN) and loaded
// on first use only, so a page that never runs a query never downloads it.
export interface SqlJs { Database: new () => unknown }

declare global {
  interface Window { initSqlJs?: (config: { locateFile: (file: string) => string }) => Promise<SqlJs> }
}

export const ENGINE_DIR = 'vendor/sqljs/';
let engine: Promise<SqlJs> | null = null;

export function loadSql(): Promise<SqlJs> {
  engine ??= new Promise<void>((ok, fail) => {
    const script = document.createElement('script');
    script.src = `${ENGINE_DIR}sql-wasm-browser.js`;
    script.onload = () => ok();
    script.onerror = () => { engine = null; fail(new Error('the SQLite engine (vendor/sqljs/) did not load')); };
    document.head.append(script);
  }).then(() => window.initSqlJs!({ locateFile: (file) => `${ENGINE_DIR}${file}` }));
  return engine;
}
