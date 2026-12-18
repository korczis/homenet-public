'use client';
// Freshness: when the site is rebuilt while a page is open, say so and offer the new build. The
// served commit is read from revision.txt when the tab becomes visible and every two minutes.
import { useEffect, useState } from 'react';

export function Freshness({ commit }: { commit: string }) {
  const [live, setLive] = useState('');
  useEffect(() => {
    const check = async () => {
      const served = (await (await fetch('revision.txt', { cache: 'no-store' })).text()).trim();
      if (served !== commit) setLive(served);
    };
    const visible = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', visible);
    const timer = setInterval(check, 120_000);
    return () => { document.removeEventListener('visibilitychange', visible); clearInterval(timer); };
  }, [commit]);
  if (!live) return null;
  return (
    <div id="fresh-banner" role="status" className="fixed end-4 bottom-4 z-50 flex items-center gap-3 rounded-lg bg-primary-50 p-4 text-base sm:text-sm text-primary-800 shadow-sm dark:bg-gray-800 dark:text-primary-400">
      A newer build (<code>{live.slice(0, 7)}</code>) is live. <a href="" className="font-medium underline">Reload</a>
    </div>
  );
}
