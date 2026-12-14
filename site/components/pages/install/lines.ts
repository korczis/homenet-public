// The installer as the Install page walks it: the highlighted tokens of src/lib/model.mjs
// shellTokens() split into lines, and each step with the lines that do it (from the line that
// announces the step to the line before the next one). Pure, so the unit tests check it.
import { shellTokens } from '../../../src/lib/model.mjs';
import type { Line, Step } from './Walk.client';

type Token = { cls: string | null; text: string };

export function sourceLines(script: string): Line[] {
  const lines: Line[] = [[]];
  for (const t of shellTokens(script.replace(/\n$/, '')) as Token[]) {
    t.text.split('\n').forEach((part, i) => {
      if (i) lines.push([]);
      if (part) lines[lines.length - 1].push({ cls: t.cls, text: part });
    });
  }
  return lines;
}

// A step's first line is the first line from the previous step's on that names its title (the
// `# step:` comment or the `say "1/4 ..."` call); a step the script does not name gets no lines.
export function stepRanges(steps: Omit<Step, 'from' | 'to'>[], script: string | null): Step[] {
  const src = (script || '').replace(/\n$/, '').split('\n');
  let after = 0;
  const from = steps.map((s) => {
    const i = src.findIndex((l, n) => n >= after && l.includes(s.title));
    if (i < 0) return 0;
    after = i + 1;
    return i + 1;
  });
  return steps.map((s, k) => {
    const next = from.slice(k + 1).find((f) => f > 0);
    return { ...s, from: from[k], to: from[k] ? (next ? next - 1 : src.length) : 0 };
  });
}
