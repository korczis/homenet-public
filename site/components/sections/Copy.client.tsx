'use client';
// A command with a copy button (the Install page and the landing page's install line). Where the browser refuses the clipboard
// (no permission, an insecure origin), the button selects the line instead and says so, so
// Ctrl+C (or Cmd+C) still copies it.
import { useRef, useState } from 'react';

export function Copy({ command }: { command: string }) {
  const code = useRef<HTMLElement>(null);
  const [said, setSaid] = useState('Copy');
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
      <code ref={code} id="install-cmd" className="block min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-lg bg-gray-100 p-3 text-sm dark:bg-gray-700">{command}</code>
      <button type="button" id="install-copy" onClick={copy} aria-live="polite"
        className="inline-flex shrink-0 items-center justify-center rounded-lg bg-primary-700 px-3 py-2 text-sm font-medium text-white hover:bg-primary-800 focus:ring-4 focus:ring-primary-300 dark:bg-primary-600 dark:hover:bg-primary-700 dark:focus:ring-primary-800">
        {said}
      </button>
    </div>
  );
}
