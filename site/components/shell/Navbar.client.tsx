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
import { Button, ButtonLink } from '../ui/Button';


export function ThemeToggle() {
  const { toggleMode } = useThemeMode();
  return (
    <Button id="theme-toggle" variant="icon" size="icon" onClick={toggleMode} aria-label="Toggle dark mode" title="Toggle dark mode">
      <Icon name="moon" id="theme-toggle-dark-icon" className="h-5 w-5 dark:hidden" />
      <Icon name="sun" id="theme-toggle-light-icon" className="hidden h-5 w-5 dark:block" />
    </Button>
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
            <span className="me-3 hidden lg:inline">
              <Button id="toggleSidebar" variant="icon" size="icon" onClick={toggleCollapsed} aria-expanded={!collapsed} aria-controls="sidebar">
                <span className="sr-only">Collapse the sidebar</span>
                <Icon name="menu" />
              </Button>
            </span>
            <Button id="toggleSidebarMobile" variant="icon" size="icon" onClick={toggleOpen} aria-expanded={open} aria-controls="sidebar" className="me-2 lg:hidden">
              <span className="sr-only">Open the menu</span>
              <Icon name={open ? 'close' : 'menu'} />
            </Button>
            <a href={pageHref('overview')} className="me-4 flex min-h-11 items-center md:me-14">
              <span className="me-3 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary-700 font-bold text-white">h</span>
              <span className="self-center whitespace-nowrap text-2xl font-semibold dark:text-white">homenet</span>
            </a>
            <Search />
          </div>
          <div className="flex items-center">
            <Button id="search-toggle" variant="icon" size="icon" onClick={() => setSearching(!searching)} aria-expanded={searching}
              aria-controls="site-search-form" aria-label={searching ? 'Close the search' : 'Search (or press /)'} title="Search (/)"
              className="md:hidden">
              <Icon name={searching ? 'close' : 'search'} className="h-5 w-5" />
            </Button>
            <span className="hidden sm:inline-flex"><ButtonLink href={REPO_URL} variant="icon" size="icon">GitHub</ButtonLink></span>
            <ThemeToggle />
          </div>
        </div>
      </div>
    </nav>
  );
}
