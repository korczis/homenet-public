'use client';
// A command with a copy button (the Install page and the landing page's install line). Where the browser refuses the clipboard
// (no permission, an insecure origin), the button selects the line instead and says so, so
// Ctrl+C (or Cmd+C) still copies it.
import { useRef, useState, type ReactNode } from 'react';
import { Button } from '../ui/Button';

export function Copy({ command }: { command: string }) {
  const code = useRef<HTMLElement>(null);
  // The initial, server-rendered label is bilingual; the two states set after a click (and only
  // seen then) stay single strings — the e2e install test reads them as "Copied" and "Selected…".
  // The two halves inherit the button's own text colour (not the muted BiInline grey), so the
  // English half keeps its contrast on the primary button fill (axe, both themes).
  const [said, setSaid] = useState<ReactNode>(<><span lang="cs">Kopírovat</span>{' '}<span lang="en">Copy</span></>);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setSaid('Copied');
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code.current!);
      getSelection()!.removeAllRanges();
      getSelection()!.addRange(range);
      setSaid('Selected: press Ctrl+C');
    }
  };
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      {/* tabIndex 0: the line scrolls sideways when the bilingual copy button leaves it too little
          room, and a scrollable region must be reachable by keyboard (axe scrollable-region-focusable).
          The focus indicator is the browser's own outline, not a Pro focus ring (that class list
          lives only in components/ui/, enforced by ui-layer.test.mjs). */}
      <code ref={code} id="install-cmd" tabIndex={0} className="block min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-lg bg-gray-100 p-3 text-sm text-gray-900 dark:bg-gray-700 dark:text-white">{command}</code>
      <Button id="install-copy" onClick={copy} aria-live="polite" className="shrink-0">{said}</Button>
    </div>
  );
}
