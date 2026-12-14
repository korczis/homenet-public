'use client';
// Try the API in the page: pick an endpoint of the OpenAPI document, fetch the static file it
// names from this site, and read the answer with its status and size. The endpoint is in the
// address (?try=), so a call is a link. There is no server: every answer is a published file.
import { useEffect, useState } from 'react';
import { Select } from '../../viz/Controls';
import { getState, setState } from '../../viz/url-state.client';
import { Card } from '../../ui/Card';

export interface Endpoint { path: string; file: string }

export function TryIt({ endpoints }: { endpoints: Endpoint[] }) {
  const defaults = { try: endpoints[0].file };
  const [file, setFile] = useState(defaults.try);
  const [out, setOut] = useState<{ status: string; body: string } | null>(null);
  useEffect(() => {
    const f = getState(defaults).try;
    if (endpoints.some((e) => e.file === f)) setFile(f);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const pick = (f: string) => { setFile(f); setOut(null); setState({ try: f }, defaults); };
  const send = async () => {
    const res = await fetch(file, { cache: 'no-store' });
    const text = await res.text();
    const body = res.ok ? JSON.stringify(JSON.parse(text), null, 2) : text.slice(0, 200);
    setOut({ status: `HTTP ${res.status}, ${text.length} bytes`, body });
  };
  return (
    <Card title="Try it" subtitle="GET any endpoint from this site; the answer is the static file the OpenAPI document describes.">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Select id="try-endpoint" label="Endpoint" options={endpoints.map((e) => [e.file, e.path])} value={file} onChange={pick} />
        <button type="button" id="try-send" onClick={send}
          className="rounded-lg bg-primary-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-primary-800 focus:ring-4 focus:ring-primary-300 dark:bg-primary-600 dark:hover:bg-primary-700 dark:focus:ring-primary-800">
          GET {file}
        </button>
      </div>
      {out ? (
        <>
          <p className="mb-2 text-sm text-gray-500 dark:text-gray-400" data-try-status>{out.status}</p>
          <pre id="try-output" className="max-h-[32rem] overflow-auto rounded-lg bg-gray-100 p-4 text-sm text-gray-900 dark:bg-gray-900 dark:text-gray-100">{out.body}</pre>
        </>
      ) : null}
    </Card>
  );
}
