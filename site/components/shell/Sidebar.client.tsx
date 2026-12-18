'use client';
// The Flowbite Pro sidebar (flowbite-react Sidebar, as in the Pro Next.js dashboard): the story
// pages in their groups, then the catalogue of every entity kind with its count, the machines in
// a collapsible list, and the source and data links. The current page is derived from the
// address (activeOf in src/lib/site.mjs), so the static markup already marks it.
import { Sidebar, SidebarCollapse, SidebarItem, SidebarItemGroup, SidebarItems } from 'flowbite-react';
import { usePathname } from 'next/navigation';
import type { ComponentProps } from 'react';
import { activeOf, REPO_URL } from '../../src/lib/site.mjs';
import { Icon, type IconName } from '../ui/Icon';
import { useSidebar } from './SidebarState.client';

export interface NavPage { id: string; file: string; title: string }
export interface Nav {
  groups: { title: string; pages: NavPage[] }[];
  pages: NavPage[];
  kinds: { kind: string; plural: string; index: string; icon: string; count: number }[];
  hosts: { id: string; file: string }[];
  docs?: { slug: string; file: string; title: string }[];
}

const icons = new Map<string, (p: ComponentProps<'svg'>) => React.ReactElement>();
const icon = (name: string) => {
  if (!icons.has(name)) icons.set(name, (p) => <Icon name={name as IconName} className={p.className} />);
  return icons.get(name)!;
};

const ON = 'bg-gray-100 dark:bg-gray-700';
// Every entry is a 44 px tap target (the sidebar is the phone's menu).
const ITEM = 'min-h-11';
const HEADING = 'px-2 pt-2 pb-1 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400';

export function AppSidebar({ nav }: { nav: Nav }) {
  const { collapsed, open, close } = useSidebar();
  const pathname = usePathname();
  const active = activeOf(pathname, nav);
  const here = `${(pathname.split('/').pop() || 'index').replace(/\.html$/, '')}.html`;
  const doc = (nav.docs || []).find((d) => d.file === here);
  const heading = (title: string) => (collapsed ? null : <li className={HEADING}>{title}</li>);
  return (
    <>
      <Sidebar aria-label="Sidebar" as="aside" id="sidebar" collapsed={collapsed}
        theme={{ root: { inner: 'h-full overflow-y-auto overflow-x-hidden bg-white px-3 py-4 dark:bg-gray-800' } }}
        className={`fixed top-0 left-0 z-20 h-full shrink-0 border-r border-gray-200 pt-16 transition-transform duration-75 lg:translate-x-0 dark:border-gray-700 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <SidebarItems>
          {nav.groups.map((g) => (
            <SidebarItemGroup key={g.title}>
              {heading(g.title)}
              {g.pages.map((p) => (
                <SidebarItem key={p.id} href={p.file} icon={icon(p.id)} data-nav={p.id} active={active.page === p.id}
                  aria-current={active.page === p.id ? 'page' : undefined} className={`${ITEM} ${active.page === p.id ? ON : ''}`}>
                  {p.title}
                </SidebarItem>
              ))}
              {g.pages.some((p) => p.id === 'docs') ? (
                <SidebarCollapse icon={icon('docs')} label="Every document" open={Boolean(doc)} className={ITEM}>
                  {(nav.docs || []).map((d) => (
                    <SidebarItem key={d.slug} href={d.file} data-nav-doc={d.slug} aria-current={doc === d ? 'page' : undefined}
                      className={`${ITEM} ${doc === d ? ON : ''}`}>
                      {d.title}
                    </SidebarItem>
                  ))}
                </SidebarCollapse>
              ) : null}
            </SidebarItemGroup>
          ))}
          <SidebarItemGroup>
            {heading('Catalogue')}
            <SidebarCollapse icon={icon('network')} label="Every machine" open={active.kind === 'host'} className={ITEM}>
              {nav.hosts.map((h) => (
                <SidebarItem key={h.id} href={h.file} data-nav-host={h.id} aria-current={active.host === h.id ? 'page' : undefined}
                  className={`${ITEM} ${active.host === h.id ? ON : ''}`}>
                  {h.id}
                </SidebarItem>
              ))}
            </SidebarCollapse>
            {nav.kinds.map((k) => (
              <SidebarItem key={k.kind} href={k.index} icon={icon(k.icon)} label={String(k.count)} labelColor="gray"
                data-nav-kind={k.kind} aria-current={active.catalogue && active.kind === k.kind ? 'page' : undefined}
                className={`${ITEM} ${active.kind === k.kind ? ON : ''}`}>
                {k.plural}
              </SidebarItem>
            ))}
          </SidebarItemGroup>
          <SidebarItemGroup>
            <SidebarItem href={REPO_URL} icon={icon('link')} className={ITEM}>Source on GitHub</SidebarItem>
            <SidebarItem href="data/homenet.json" icon={icon('link')} className={ITEM}>The data (JSON)</SidebarItem>
          </SidebarItemGroup>
        </SidebarItems>
      </Sidebar>
      {open ? <div id="sidebar-backdrop" onClick={close} aria-hidden="true" className="fixed inset-0 z-10 bg-gray-900/50 lg:hidden dark:bg-gray-900/90" /> : null}
    </>
  );
}
