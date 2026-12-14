// The one deployment configuration: where the public repository and its GitHub Pages site live.
// next.config.mjs (the base path), src/lib/site.mjs (canonical addresses, the installer line),
// src/lib/docs.mjs (links and images into the repository), mcp/server.mjs (the published data),
// playwright.config.mjs and scripts/serve.mjs (the base the export is served under) read it,
// so a move of the repository or the site is one edit here. checkDeploy() refuses a
// configuration whose site address and base path disagree; next.config.mjs runs it, so such a
// change fails `next build`. Pure; runs in Node and the browser.

export const REPO_URL = 'https://github.com/korczis/homenet-public';
export const BRANCH = 'main';
export const RAW = 'https://raw.githubusercontent.com/korczis/homenet-public/main';
export const PAGES_URL = 'https://korczis.github.io/homenet-public/';
export const BASE_PATH = '/homenet-public';
export const PUBLISHED_DATA = `${PAGES_URL}data/homenet.json`;
// The job that checks production after each deployment; a fleet hub finds it by this name
// (a prefix of the job's name in the Pages workflow) and api/project.json names it.
export const VERIFY_JOB = 'Verify production';

// A file or a folder of the public repository on GitHub.
export const blob = (path) => `${REPO_URL}/blob/${BRANCH}/${path}`;
export const tree = (path) => `${REPO_URL}/tree/${BRANCH}/${path}`;

// Every way the addresses can disagree, as sentences; [] when they agree.
export function deployProblems({ pagesUrl, basePath, repoUrl, raw }) {
  const problems = [];
  if (!pagesUrl.endsWith('/')) problems.push(`PAGES_URL ${pagesUrl} must end with /`);
  if (new URL(pagesUrl).pathname !== `${basePath}/`) problems.push(`PAGES_URL path ${new URL(pagesUrl).pathname} is not BASE_PATH ${basePath}/`);
  const repo = new URL(repoUrl).pathname;
  if (!raw.startsWith(`https://raw.githubusercontent.com${repo}/`)) problems.push(`RAW ${raw} is not of the repository ${repoUrl}`);
  return problems;
}

// Throws when the configuration disagrees with itself; returns the base path otherwise.
export function checkDeploy(c = { pagesUrl: PAGES_URL, basePath: BASE_PATH, repoUrl: REPO_URL, raw: RAW }) {
  const problems = deployProblems(c);
  if (problems.length) throw new Error(`deployment configuration (src/lib/deploy.mjs): ${problems.join('; ')}`);
  return c.basePath;
}
