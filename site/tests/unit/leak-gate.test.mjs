import { describe, expect, it } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import * as g from '../../scripts/leak-gate.mjs';

// Address-shaped fixtures are assembled at run time, so this file passes the gate it tests.
const ip = (...p) => p.join('.');
const hex = ['aa', 'bb', 'cc', 'dd', 'ee', 'ff'];
const ip6 = (...p) => p.join(':');

function tree() {
  const dir = mkdtempSync(join(tmpdir(), 'leak-'));
  mkdirSync(join(dir, '_next/static'), { recursive: true });
  mkdirSync(join(dir, 'node_modules'));
  writeFileSync(join(dir, 'clean.html'), '<p>core and pi at 12:30:45, a::before {}</p>');
  writeFileSync(join(dir, '_next/static', 'lib.js'), `const v = "${ip(1, 2, 3, 4)}";`);
  writeFileSync(join(dir, 'node_modules', 'x.js'), ip(10, 0, 0, 1));
  writeFileSync(join(dir, 'logo.png'), ip(10, 0, 0, 1));
  return dir;
}

describe('addresses', () => {
  it('finds IPv6 in full and compressed form, not clock times or code', () => {
    expect(g.isIpv6(ip6('fd7a', '115c', 'a1e0', '', '1'))).toBe(true);
    expect(g.isIpv6(ip6('2001', 'db8', '0', '0', '0', '0', '0', '1'))).toBe(true);
    expect(g.isIpv6(ip6('fe80', '', '1'))).toBe(true);
    expect(g.isIpv6(ip6('12', '30', '45'))).toBe(false);
    expect(g.isIpv6(ip6('a', '', 'b'))).toBe(false);
    expect(g.isIpv6(ip6('a', '', 'b', '', 'c'))).toBe(false);
    expect(g.isIpv6(ip6('', '', '1'))).toBe(false);
    expect(g.isIpv6(ip6('1', '2', '3', '4', '5', '6', '7'))).toBe(false);
  });

  it('counts IPv4, IPv6 and MACs with any separator, never returning them', () => {
    const text = [
      `host ${ip(192, 168, 1, 10)}`,
      `tail ${ip6('fd7a', '115c', 'a1e0', '', 'ab12')}`,
      `m1 ${hex.join(':')}`, `m2 ${hex.join('-').toUpperCase()}`,
      `m3 ${['aabb', 'ccdd', 'eeff'].join('.')}`,
      `mixed ${hex.slice(0, 3).join(':')}-${hex.slice(3).join('-')}`,
    ].join('\n');
    expect(g.scanText(text)).toEqual({ ipv4: 1, ipv6: 1, mac: 3 });
    expect(g.scanText('nothing here, 12:30:45, std::map')).toEqual({ ipv4: 0, ipv6: 0, mac: 0 });
  });
});

describe('walking and scanning', () => {
  it('skips dependencies and binaries, exempts build bundles', () => {
    const dir = tree();
    expect(g.scanPaths([dir])).toEqual({ files: 1, skipped: { _next: 1, '.next': 0 }, findings: [] });
    expect(g.exempt(join(dir, '_next/static', 'lib.js'), dir).dir).toBe('_next');
    expect(g.exempt(join(dir, 'clean.html'), dir)).toBeNull();
    writeFileSync(join(dir, 'leak.md'), `at ${ip(10, 1, 2, 3)}`);
    expect(g.scanPaths([dir]).findings).toEqual([{ file: join(dir, 'leak.md'), ipv4: 1, ipv6: 0, mac: 0 }]);
    expect(g.walk(join(dir, 'leak.md'))).toEqual([join(dir, 'leak.md')]);
    expect(() => g.walk(join(dir, 'missing'))).toThrow(/no such path/);
  });
});

describe('main', () => {
  it('needs a path', () => {
    const err = [];
    expect(g.main([], { err: (m) => err.push(m) })).toBe(2);
    expect(err[0]).toMatch(/usage/);
  });

  it('passes a clean tree and refuses a leak without printing it', () => {
    const dir = tree();
    const log = [];
    const err = [];
    const io = { log: (m) => log.push(m), err: (m) => err.push(m) };
    expect(g.main([dir, '--quiet'], io)).toBe(0);
    expect(log.at(-1)).toMatch(/1 files, 0 with findings/);
    expect(log[0]).toMatch(/exempt: \*\/_next\/ .*, 1 files/);
    expect(log[1]).toMatch(/exempt: \*\/\.next\/ .*, 0 files/);
    const addr = ip6('fd7a', '115c', 'a1e0', '', 'ab12');
    writeFileSync(join(dir, 'leak.md'), `the ${addr}`);
    expect(g.main([dir], io)).toBe(1);
    expect(err.join('\n')).toMatch(/LEAK .*leak\.md: ipv4=0 ipv6=1 mac=0/);
    expect([...log, ...err].join('\n')).not.toContain(addr);
  });
});
