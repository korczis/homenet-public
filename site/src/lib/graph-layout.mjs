// A GraphSpec (src/lib/graph-spec.mjs) with its positions, at build time (Node only). ELK answers
// with a promise and a page's data is read synchronously, so ELK runs in a worker thread
// (scripts/elk-worker.mjs) and this thread sleeps until its answer is there. One worker serves every
// graph of the process: starting Node and ELK for each of the site's 57 took ten times as long as
// the layouts themselves (39 s to 4 s, measured 2026-12-18). The positions ship with the page, so
// the browser never downloads a layout engine. Deterministic: the same data gives the same positions.
import { join } from 'node:path';
import { rootOf } from './source.mjs';

// Asked of Node at run time: a bundler that sees `new Worker(...)` would try to bundle the file.
const { MessageChannel, receiveMessageOnPort, Worker } = process.getBuiltinModule('node:worker_threads');

const workers = new Map();
function worker(root) {
  if (!workers.has(root)) {
    const { port1, port2 } = new MessageChannel();
    const ready = new Int32Array(new SharedArrayBuffer(4));
    new Worker(join(root, 'site/scripts/elk-worker.mjs'), { workerData: { port: port2, ready }, transferList: [port2] }).unref();
    port1.unref();
    workers.set(root, { port: port1, ready });
  }
  return workers.get(root);
}

// How long one layout may take before the build is told, not left hanging.
export const LIMIT = 120_000;

// The layouts of this process by what they depend on, which the page a node links to is not: the
// network is drawn on three pages.
const known = new Map();

export function withLayouts(spec, root = rootOf(), limit = LIMIT) {
  const question = JSON.stringify({ ...spec, nodes: spec.nodes.map(({ href: _href, ...n }) => n) });
  if (!known.has(question)) known.set(question, ask(question, spec, root, limit));
  return { ...spec, layouts: JSON.parse(known.get(question)) };
}

function ask(question, spec, root, limit) {
  const { port, ready } = worker(root);
  Atomics.store(ready, 0, 0);
  port.postMessage(question);
  if (Atomics.wait(ready, 0, 0, limit) === 'timed-out') {
    workers.delete(root);
    throw new Error(`no layout of ${spec.nodes.length} nodes after ${limit} ms (site/scripts/elk-worker.mjs)`);
  }
  const { layouts, error } = receiveMessageOnPort(port).message;
  if (error) throw new Error(`ELK could not lay out a graph: ${error}`);
  return layouts;
}
