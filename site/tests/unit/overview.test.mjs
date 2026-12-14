// The landing page (components/pages/Overview.tsx) at the edges of the data: the hero's build
// label and its h1, the three demos with the scenario the data makes most telling, and each demo
// left out when the data has no such scenario (no single point of failure, no machine away from
// home, no pipeline), down to no demo at all and nothing measured.
import { describe, expect, it, vi } from 'vitest';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('next/navigation', () => ({ usePathname: () => '/homenet-public/' }));

const { site } = await import('../../src/data.ts');
const { Overview } = await import('../../components/pages/Overview.tsx');
const { pageHref } = await import('../../src/lib/links.mjs');

const s = site();
const render = (data) => renderToStaticMarkup(h(Overview, { site: { ...s, data } }));
const demos = (markup) => [...markup.matchAll(/data-demo="([a-z]+)"/g)].map((m) => m[1]);

describe('the landing page', () => {
  it('leads with an h1, an honest build label, the install line and three demos', () => {
    const markup = render(s.data);
    expect(markup.match(/<h1[ >]/g)).toHaveLength(1);
    expect(markup).toContain(`>${s.built.commit.slice(0, 7)}</code>`);
    expect(markup).toContain(`measured <time dateTime="${s.data.measured.measured_at}">`);
    expect(markup).toContain('(snapshot)');
    expect(markup).not.toContain('>Live<');
    expect(markup).toContain('id="install-copy"');
    expect(demos(markup)).toEqual(['network', 'dns', 'observability']);
    expect(markup).toContain(`href="${pageHref('observability')}?break=`);
    expect(markup).toContain(`href="${pageHref('dns')}?client=`);
    expect(markup).toContain(`href="${pageHref('network')}?stop=`);
  });

  it('leaves out a demo the data has no scenario for, and says when nothing is measured', () => {
    const { measured, ...unmeasured } = s.data;
    expect(measured).toBeTruthy();
    const bare = {
      ...unmeasured,
      links: [],
      hosts: s.data.hosts.map((x) => ({ ...x, attachment: x.attachment === 'tailnet' ? 'lan' : x.attachment })),
      monitoring: { ...s.data.monitoring, pipeline: { nodes: [], edges: [] } },
    };
    const markup = render(bare);
    expect(demos(markup)).toEqual([]);
    expect(markup).not.toContain('id="demos"');
    expect(markup).toContain('nothing measured yet (snapshot)');
    expect(markup).toContain('Nothing measured is published yet');
  });

  it('says when no resolver is left to answer, and when no subnet router is needed', () => {
    const one = { ...s.data, dns: { ...s.data.dns, resolvers: s.data.dns.resolvers.slice(0, 1) } };
    expect(render(one)).toContain('no answer: every resolver is down');
    const noRouter = { ...s.data, hosts: s.data.hosts.map((x) => (s.data.dns.resolvers.includes(x.name) ? { ...x, tailnet: false } : x)) };
    const markup = render(noRouter);
    expect(demos(markup)).toContain('dns');
    expect(markup).not.toContain('reached through');
  });
});
