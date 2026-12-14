'use client';
// The steps of joining, walked one at a time: a step (clicked, Previous / Next, or ?step=N)
// lights up the installer lines that do it and scrolls them into view. Every step and every line
// of the installer is in the static markup; without the script the steps stand alone.
import { useEffect, useRef, useState } from 'react';
import { Card } from '../../ui/Card';
import { getState, setState } from '../../viz/url-state.client';

export type Step = { title: string; who: 'owner' | 'script'; from: number; to: number };
export type Line = { cls: string | null; text: string }[];

const DEFAULTS = { step: '' };
const BUTTON = 'inline-flex items-center rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-900 hover:bg-gray-100 focus:ring-4 focus:ring-primary-300 disabled:opacity-50 dark:border-gray-600 dark:bg-gray-800 dark:text-white dark:hover:bg-gray-700 dark:focus:ring-gray-700';

export function Walk({ steps, lines, source }: { steps: Step[]; lines: Line[] | null; source: React.ReactNode }) {
  const [step, setStep] = useState(0);
  const pre = useRef<HTMLPreElement>(null);
  const go = (n: number, scroll = true) => {
    setStep(n);
    setState({ step: n ? String(n) : '' }, DEFAULTS);
    const first = steps[n - 1]?.from;
    if (scroll && first) pre.current?.querySelector(`[data-line="${first}"]`)?.scrollIntoView({ block: 'nearest' });
  };
  useEffect(() => {
    const n = Number(getState(DEFAULTS).step);
    if (Number.isInteger(n) && n >= 1 && n <= steps.length) go(n, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [steps]);
  const at = steps[step - 1];
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <Card title="The steps" subtitle="Pick a step to see the lines of the installer that do it.">
        <ol className="relative ms-3 border-s border-gray-200 dark:border-gray-700">
          {steps.map((s, i) => (
            <li key={s.title} className="mb-6 ms-6" data-step={i + 1} aria-current={step === i + 1 ? 'step' : undefined}>
              <span className={`absolute -start-3 flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ring-8 ring-white dark:ring-gray-800 ${s.who === 'owner' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300' : 'bg-primary-100 text-primary-800 dark:bg-primary-900 dark:text-primary-300'}`}>{i + 1}</span>
              <button type="button" onClick={() => go(step === i + 1 ? 0 : i + 1)} className={`text-left font-semibold hover:underline ${step === i + 1 ? 'text-primary-700 dark:text-primary-500' : 'text-gray-900 dark:text-white'}`}>
                {s.title.charAt(0).toUpperCase() + s.title.slice(1)}
              </button>
              <p className="text-sm text-gray-500 dark:text-gray-400">{s.who === 'owner' ? 'done by the owner, after the script' : 'done by the script'}{s.from ? `, lines ${s.from} to ${s.to}` : ''}</p>
            </li>
          ))}
        </ol>
        <div className="flex gap-2">
          <button type="button" id="step-prev" className={BUTTON} disabled={step <= 1} onClick={() => go(step - 1)}>Previous</button>
          <button type="button" id="step-next" className={BUTTON} disabled={step >= steps.length} onClick={() => go(step + 1)}>Next</button>
        </div>
      </Card>
      {lines && (
        <Card title="The installer, line by line" subtitle={source}>
          <pre ref={pre} id="install-source" className="sh-code max-h-[32rem] overflow-auto rounded-lg bg-gray-50 p-4 text-sm dark:bg-gray-900">
            <code>{lines.map((l, i) => (
              <span key={i} data-line={i + 1} data-lit={String(Boolean(at && i + 1 >= at.from && i + 1 <= at.to))}
                className={`block min-h-[1lh] ${at && i + 1 >= at.from && i + 1 <= at.to ? 'bg-yellow-100 dark:bg-gray-700' : ''}`}>
                {l.map((t, j) => (t.cls ? <span key={j} className={t.cls}>{t.text}</span> : t.text))}
              </span>
            ))}</code>
          </pre>
        </Card>
      )}
    </div>
  );
}
