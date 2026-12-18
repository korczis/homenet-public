// The worker thread src/lib/graph-layout.mjs asks for layouts: a GraphSpec as JSON in, its layouts
// (or what went wrong) out, then the waiting thread is woken.
import { workerData } from 'node:worker_threads';
import { layout } from './elk-layout.mjs';

export function serve({ port, ready }) {
  port.on('message', async (spec) => {
    const answer = await layout(JSON.parse(spec)).then((l) => ({ layouts: JSON.stringify(l) }), (e) => ({ error: e.message }));
    port.postMessage(answer);
    Atomics.store(ready, 0, 1);
    Atomics.notify(ready, 0);
  });
}

/* c8 ignore next -- the worker's entry; the tests run serve() in their own thread */
if (workerData?.port) serve(workerData);
