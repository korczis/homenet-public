// The one deployment configuration (src/lib/deploy.mjs): the site's address, its base path and
// the repository agree, and the build refuses a configuration where they do not.
import { describe, expect, it } from 'vitest';
import * as d from '../../src/lib/deploy.mjs';
import config, { BASE_PATH } from '../../next.config.mjs';

const real = { pagesUrl: d.PAGES_URL, basePath: d.BASE_PATH, repoUrl: d.REPO_URL, raw: d.RAW };

describe('deployment configuration', () => {
  it('agrees with itself, and next.config.mjs exports under its base path', () => {
    expect(d.deployProblems(real)).toEqual([]);
    expect(new URL(d.PAGES_URL).pathname).toBe(`${d.BASE_PATH}/`);
    expect(d.checkDeploy()).toBe(d.BASE_PATH);
    expect(BASE_PATH).toBe(d.BASE_PATH);
    expect(config.basePath).toBe(d.BASE_PATH);
    expect(d.PUBLISHED_DATA).toBe(`${d.PAGES_URL}data/homenet.json`);
    expect(d.blob('LICENSE.md')).toBe(`${d.REPO_URL}/blob/${d.BRANCH}/LICENSE.md`);
    expect(d.tree('site')).toBe(`${d.REPO_URL}/tree/${d.BRANCH}/site`);
  });

  it('refuses a site address whose path is not the base path', () => {
    expect(() => d.checkDeploy({ ...real, basePath: '/elsewhere' })).toThrow('PAGES_URL path /homenet-public/ is not BASE_PATH /elsewhere/');
    expect(d.deployProblems({ ...real, pagesUrl: 'https://korczis.github.io/homenet-public' })[0]).toMatch(/must end with \//);
  });

  it('refuses raw files of another repository', () => {
    expect(d.deployProblems({ ...real, raw: 'https://raw.githubusercontent.com/someone/else/main' })).toEqual([
      `RAW https://raw.githubusercontent.com/someone/else/main is not of the repository ${d.REPO_URL}`,
    ]);
  });
});
