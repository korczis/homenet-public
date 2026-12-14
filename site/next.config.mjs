// Next.js static export served by GitHub Pages under /homenet-public/: every route is written as
// the flat X.html file the vanilla site had (trailingSlash false), and the browser source maps
// ship so that the Playwright coverage maps back to the source files (scripts/e2e-coverage.mjs).
// The base path comes from the one deployment configuration, checked before the build.
import { checkDeploy } from './src/lib/deploy.mjs';

export const BASE_PATH = checkDeploy();

const config = {
  output: 'export',
  basePath: BASE_PATH,
  trailingSlash: false,
  productionBrowserSourceMaps: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false,
};

export default config;
