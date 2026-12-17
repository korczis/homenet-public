// The root layout: the Flowbite Pro admin shell around every page (fixed navbar, sidebar drawer,
// main column with the footer), the theme script that runs before the first paint, the WebMCP
// tools and the offline service worker of every page, and the site-wide metadata. A page renders
// its own header and body inside <main>.
//
// GitHub Pages answers an unknown address at any depth (/homenet-public/a/b/c) with 404.html,
// whose relative addresses (links, the search index, the worker, the SQL engine) would then
// resolve under /a/b/. DEPTH, the first script of <head>, adds <base href="BASE_PATH/"> on
// exactly such a page. Every real page is a flat X.html directly under the base, where the
// document's own address already is that base, so it carries no <base> and its #fragment links
// keep pointing at the page itself.
import '@fontsource-variable/inter';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import { BRAND, ICONS, MANIFEST, THEME } from '../src/lib/h5bp.mjs';
import type { ReactNode } from 'react';
import { ThemeModeScript } from 'flowbite-react';
import { StoreInit } from 'flowbite-react/store/init';
import { Offline } from '../components/offline/Offline.client';
import { Footer } from '../components/shell/Footer';
import { Navbar } from '../components/shell/Navbar.client';
import { Ready } from '../components/shell/Ready.client';
import { AppSidebar } from '../components/shell/Sidebar.client';
import { Main, SidebarState } from '../components/shell/SidebarState.client';
import { WebMcp } from '../components/webmcp/WebMcp.client';
import { BASE_PATH } from '../src/lib/deploy.mjs';
import { siteUrl } from '../src/lib/links.mjs';
import { ogImage } from '../src/lib/seo.mjs';
import { site } from '../src/data';

// theme-color and color-scheme (HTML5 Boilerplate): the browser chrome in the brand colour of
// each theme, from src/lib/h5bp.mjs.
export const viewport: Viewport = {
  themeColor: [{ media: '(prefers-color-scheme: light)', color: BRAND }, { media: '(prefers-color-scheme: dark)', color: THEME.dark }],
  colorScheme: 'light dark',
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  icons: ICONS,
  manifest: MANIFEST,
  openGraph: { type: 'website', siteName: 'homenet', images: [ogImage()] },
  twitter: { card: 'summary_large_image', images: [ogImage().url] },
};

export const DEPTH = `(function(){var b=${JSON.stringify(`${BASE_PATH}/`)},p=location.pathname;`
  + `if(p.indexOf(b)===0&&p.slice(b.length).indexOf('/')>=0){var e=document.createElement('base');e.href=b;document.head.prepend(e);}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  const { nav, built } = site();
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script id="base-depth" dangerouslySetInnerHTML={{ __html: DEPTH }} />
        <ThemeModeScript />
      </head>
      <body className="bg-gray-50 antialiased dark:bg-gray-800">
        <StoreInit dark prefix="" version={4} />
        <SidebarState>
          <Navbar />
          <div className="flex overflow-hidden bg-gray-50 pt-16 dark:bg-gray-900">
            <AppSidebar nav={nav} />
            <Main>
              <main>{children}</main>
              <Footer nav={nav} built={built} />
            </Main>
          </div>
        </SidebarState>
        <div id="frame-backdrop" className="fixed inset-0 z-40 hidden bg-gray-900/50 dark:bg-gray-900/80" />
        <WebMcp />
        <Offline commit={built.commit} />
        <Ready />
      </body>
    </html>
  );
}
