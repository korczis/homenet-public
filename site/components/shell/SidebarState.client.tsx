'use client';
// The shell's sidebar state, as in the Flowbite Pro Next.js dashboard: collapsed to icons on a
// desktop, a drawer that opens over the page on a phone. The navbar toggles it; the sidebar and
// the main column read it.
import { createContext, useContext, useState, type ReactNode } from 'react';

const State = createContext({
  collapsed: false, open: false, toggleCollapsed: () => {}, toggleOpen: () => {}, close: () => {},
});

export function SidebarState({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [open, setOpen] = useState(false);
  const value = {
    collapsed, open,
    toggleCollapsed: () => setCollapsed(!collapsed),
    toggleOpen: () => setOpen(!open),
    close: () => setOpen(false),
  };
  return <State.Provider value={value}>{children}</State.Provider>;
}

export const useSidebar = () => useContext(State);

// The main column beside the sidebar: its margin follows the sidebar's width on a desktop.
export function Main({ children }: { children: ReactNode }) {
  const { collapsed } = useSidebar();
  return (
    <div id="main-content" className={`relative h-full w-full overflow-y-auto bg-gray-50 dark:bg-gray-900 ${collapsed ? 'lg:ms-16' : 'lg:ms-64'}`}>
      {children}
    </div>
  );
}
