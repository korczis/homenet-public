'use client';
// The global search in the navbar: every page and every entity, from the derived index
// data/search.json (loaded on first use), ranked by src/lib/search.mjs. "/" or Ctrl/Cmd+K
// focuses it; arrows move; Enter opens; Escape closes; a click elsewhere closes it.
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { rank } from '../../src/lib/search.mjs';
import { Icon } from '../ui/Icon';

interface Item { t: string; k: string; h: string; x: string }

let index: Promise<Item[]> | null = null;
const load = () => {
  index = index || fetch('data/search.json').then((r) => r.json());
  return index;
};

export function Search() {
  const form = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [hits, setHits] = useState<Item[] | null>(null);
  const [active, setActive] = useState(-1);
  const close = () => { setHits(null); setActive(-1); };
  useEffect(() => {
    const focus = (e: globalThis.KeyboardEvent) => {
      const typing = /^(INPUT|SELECT|TEXTAREA)$/.test((document.activeElement as HTMLElement).tagName);
      if ((e.key === '/' && !typing) || (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey))) {
        e.preventDefault();
        input.current!.focus();
      }
    };
    const outside = (e: MouseEvent) => { if (!form.current!.contains(e.target as Node)) close(); };
    document.addEventListener('keydown', focus);
    document.addEventListener('click', outside);
    return () => { document.removeEventListener('keydown', focus); document.removeEventListener('click', outside); };
  }, []);
  const onInput = async (q: string) => {
    const items = await load();
    if (!q.trim()) close();
    else { setHits(rank(items, q)); setActive(-1); }
  };
  const onKey = (e: KeyboardEvent) => {
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && hits && hits.length) {
      e.preventDefault();
      setActive((active + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length);
    } else if (e.key === 'Escape') {
      close();
      input.current!.blur();
    }
  };
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const pick = hits && hits[Math.max(active, 0)];
    if (pick) location.href = pick.h;
  };
  return (
    <form ref={form} id="site-search-form" role="search" autoComplete="off" onSubmit={onSubmit} className="relative hidden md:block md:w-96 md:ps-2">
      <label htmlFor="site-search" className="sr-only">Search</label>
      <div className="relative">
        <div className="pointer-events-none absolute inset-y-0 start-0 flex items-center ps-3">
          <Icon name="search" className="h-5 w-5 text-gray-500 dark:text-gray-400" />
        </div>
        <input ref={input} type="search" id="site-search" role="combobox" aria-expanded={hits !== null} aria-controls="search-results"
          aria-autocomplete="list" placeholder="Search machines, links, rules…  ( / )"
          onFocus={load} onChange={(e) => onInput(e.target.value)} onKeyDown={onKey}
          className="block w-full rounded-lg border border-gray-300 bg-gray-50 p-2 ps-10 text-base text-gray-900 focus:border-primary-500 focus:ring-primary-500 sm:text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400" />
      </div>
      <ul id="search-results" role="listbox" hidden={hits === null}
        className="absolute z-50 mt-1 max-h-96 w-full divide-y divide-gray-100 overflow-y-auto rounded-lg border border-gray-200 bg-white shadow-lg dark:divide-gray-600 dark:border-gray-600 dark:bg-gray-700">
        {hits && hits.length ? hits.map((h, i) => (
          <li key={h.h} role="option" aria-selected={i === active} id={`sr-${i}`}>
            <a href={h.h} className={`block px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-600 ${i === active ? 'bg-gray-100 dark:bg-gray-600' : ''}`}>
              <span className="text-base font-medium text-gray-900 sm:text-sm dark:text-white">{h.t}</span>
              <span className="ms-2 text-xs text-gray-500 dark:text-gray-400">{h.k}</span>
            </a>
          </li>
        )) : <li className="px-4 py-2 text-base text-gray-500 sm:text-sm dark:text-gray-400" data-no-hit>Nothing matches.</li>}
      </ul>
    </form>
  );
}
