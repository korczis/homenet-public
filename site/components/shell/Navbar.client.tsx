'use client';
// The Flowbite Pro navbar: the sidebar toggles (a drawer on a phone, collapse to icons on a
// desktop), the logo, the global search, the source link and the theme toggle. The theme follows
// the system until the reader picks one (flowbite-react's theme mode, kept in localStorage).
// Below md the search box is folded into a search button: it, or "/" on a phone's keyboard,
// opens the same search (Search.client.tsx) as a bar under the navbar (data-search-open, styled
// in app/globals.css); Escape or the button closes it.
import { useThemeMode } from 'flowbite-react';
import { useEffect, useState } from 'react';
import { pageHref } from '../../src/lib/links.mjs';
import { REPO_URL } from '../../src/lib/site.mjs';
import { Icon } from '../ui/Icon';
import { Search } from './Search.client';
import { useSidebar } from './SidebarState.client';

const ICON_BUTTON = 'cursor-pointer rounded-lg p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-900 focus:outline-none focus:ring-4 focus:ring-gray-200 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-white dark:focus:ring-gray-700';

export function ThemeToggle() {
  const { toggleMode } = useThemeMode();
  return (
    <button id="theme-toggle" type="button" onClick={toggleMode} aria-label="Toggle dark mode" title="Toggle dark mode" className={`${ICON_BUTTON} text-sm`}>
      <Icon name="moon" id="theme-toggle-dark-icon" className="h-5 w-5 dark:hidden" />
      <Icon name="sun" id="theme-toggle-light-icon" className="hidden h-5 w-5 dark:block" />
    </button>
  );
}

// Below md the search box is hidden until the search button opens it.
const PHONE = '(max-width: 767.98px)';
const typing = () => /^(INPUT|SELECT|TEXTAREA)$/.test((document.activeElement as HTMLElement).tagName);

export function Navbar() {
  const { collapsed, open, toggleCollapsed, toggleOpen } = useSidebar();
  const [searching, setSearching] = useState(false);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === '/' && !typing() && matchMedia(PHONE).matches) setSearching(true);
      else if (e.key === 'Escape') setSearching(false);
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, []);
  useEffect(() => {
    if (searching) document.getElementById('site-search')!.focus();
  }, [searching]);
  return (
    <nav id="navbar" data-search-open={searching ? 'true' : undefined}
      className="fixed z-30 w-full border-b border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800">
      <div className="px-3 py-3 lg:px-5 lg:ps-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center justify-start">
            <button id="toggleSidebar" type="button" onClick={toggleCollapsed} aria-expanded={!collapsed} aria-controls="sidebar"
              className="me-3 hidden cursor-pointer rounded p-2 text-gray-600 hover:bg-gray-100 hover:text-gray-900 lg:inline dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-white">
              <span className="sr-only">Collapse the sidebar</span>
              <Icon name="menu" />
            </button>
            <button id="toggleSidebarMobile" type="button" onClick={toggleOpen} aria-expanded={open} aria-controls="sidebar"
              className="me-2 cursor-pointer rounded p-2 text-gray-600 hover:bg-gray-100 hover:text-gray-900 focus:bg-gray-100 focus:ring-2 focus:ring-gray-100 lg:hidden dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-white dark:focus:bg-gray-700 dark:focus:ring-gray-700">
              <span className="sr-only">Open the menu</span>
              <Icon name={open ? 'close' : 'menu'} />
            </button>
            <a href={pageHref('overview')} className="me-4 flex items-center md:me-14">
              <span className="me-3 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary-700 font-bold text-white">h</span>
              <span className="self-center whitespace-nowrap text-2xl font-semibold dark:text-white">homenet</span>
            </a>
            <Search />
          </div>
          <div className="flex items-center">
            <button id="search-toggle" type="button" onClick={() => setSearching(!searching)} aria-expanded={searching}
              aria-controls="site-search-form" aria-label={searching ? 'Close the search' : 'Search (or press /)'} title="Search (/)"
              className={`${ICON_BUTTON} md:hidden`}>
              <Icon name={searching ? 'close' : 'search'} className="h-5 w-5" />
            </button>
            <a href={REPO_URL} className={`${ICON_BUTTON} hidden text-sm font-medium sm:inline-flex`}>GitHub</a>
            <ThemeToggle />
          </div>
        </div>
      </div>
    </nav>
  );
}
