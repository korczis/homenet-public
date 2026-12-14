// Write the static JSON API (api/*.json, api/openapi.json) and llms.txt into the build output.
// The files come from src/lib/api.mjs and are checked against the OpenAPI document before any
// is written, so a build never publishes a file its own document does not describe.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { apiFiles, check } from '../src/lib/api.mjs';

// Returns the written paths, relative to `out`, in write order.
export function writeApi(out, data, eco, built) {
  const files = check(apiFiles(data, eco, built));
  for (const [rel, body] of Object.entries(files)) {
    const path = join(out, rel);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, typeof body === 'string' ? body : `${JSON.stringify(body, null, 2)}\n`);
  }
  return Object.keys(files);
}
