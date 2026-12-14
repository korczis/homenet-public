'use client';
// The in-page tool harness of the agents page: pick any tool of the registry, edit its
// arguments (an example derived from the data is filled in), call it in this browser and read
// the answer exactly as an agent would get it over WebMCP or MCP. The tool is in the address
// (?tool=), so a configured call is a link. Where the browser offers navigator.modelContext the
// page has registered the same tools with it (components/webmcp/WebMcp.client.tsx).
import { useEffect, useState } from 'react';
import { Select } from '../../viz/Controls';
import { getState, setState } from '../../viz/url-state.client';
import { Card } from '../../ui/Card';

export interface HarnessTool { name: string; description: string; example: string }

type Answer = { content: { text: string }[]; isError?: boolean };

export function Harness({ tools }: { tools: HarnessTool[] }) {
  const defaults = { tool: tools[0].name };
  const [tool, setTool] = useState(defaults.tool);
  const [args, setArgs] = useState(tools[0].example);
  const [out, setOut] = useState<{ text: string; error: boolean } | null>(null);
  const [native, setNative] = useState('');
  const pick = (name: string) => {
    setTool(name);
    setArgs(tools.find((t) => t.name === name)!.example);
    setOut(null);
    setState({ tool: name }, defaults);
  };
  useEffect(() => {
    const name = getState(defaults).tool;
    if (tools.some((t) => t.name === name)) pick(name);
    setNative(navigator.modelContext ? 'present: this page has registered every tool below with it' : 'absent in this browser: the harness below calls the same tools in the page');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const run = async () => {
    setOut({ text: 'Calling…', error: false });
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(args || '{}');
    } catch (e) {
      setOut({ text: `The arguments are not JSON: ${(e as Error).message}`, error: true });
      return;
    }
    const { descriptors } = await import('../../webmcp/runtime.client');
    const answer = await descriptors().find((d) => d.name === tool)!.execute(parsed) as Answer;
    setOut({ text: answer.content[0].text, error: Boolean(answer.isError) });
  };
  const current = tools.find((t) => t.name === tool)!;
  return (
    <Card title="Call a tool here" subtitle="The same tool an agent calls, run in this browser over the published data.">
      <p className="mb-4 text-sm text-gray-500 dark:text-gray-400">navigator.modelContext: <span data-webmcp-native>{native || 'checking…'}</span>.</p>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Select id="harness-tool" label="Tool" options={tools.map((t) => t.name)} value={tool} onChange={pick} />
      </div>
      <p className="mb-4 text-sm text-gray-500 dark:text-gray-400" data-harness-description>{current.description}</p>
      <label htmlFor="harness-args" className="mb-2 block text-sm font-medium text-gray-900 dark:text-white">Arguments (JSON)</label>
      <textarea id="harness-args" rows={4} value={args} onChange={(e) => setArgs(e.target.value)} spellCheck={false}
        className="mb-4 block w-full rounded-lg border border-gray-300 bg-gray-50 p-2.5 font-mono text-sm text-gray-900 focus:border-primary-500 focus:ring-primary-500 dark:border-gray-600 dark:bg-gray-700 dark:text-white" />
      <button type="button" id="harness-run" onClick={run}
        className="mb-4 rounded-lg bg-primary-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-primary-800 focus:ring-4 focus:ring-primary-300 dark:bg-primary-600 dark:hover:bg-primary-700 dark:focus:ring-primary-800">
        Call {tool}
      </button>
      {out ? (
        <pre id="harness-output" data-error={out.error} className={`max-h-[32rem] overflow-auto rounded-lg p-4 text-sm ${out.error ? 'bg-red-50 text-red-800 dark:bg-gray-900 dark:text-red-400' : 'bg-gray-100 text-gray-900 dark:bg-gray-900 dark:text-gray-100'}`}>{out.text}</pre>
      ) : null}
    </Card>
  );
}
