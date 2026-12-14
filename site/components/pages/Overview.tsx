// Overview (index.html), the landing page, in the Flowbite Pro marketing style. The hero is the
// page's h1 (the page renders without the shell's PageHeader): an honest build label (the commit
// and the date of the measurement this snapshot carries), what homenet is in one sentence, and
// the install line with its copy button as the primary call to action. Then the three hands-on
// demos, each with a scenario derived from the data and a deep link that opens it (the network
// what-if, the DNS simulator, the observability break-a-part), the four numbers, the network
// preview beside the latest measurement, what a reader can do here (one card per story page of
// the route table), the map of every catalogue, the positioning and the culture.
import { dnsAnswer, graphElements, pipeline, pipelineImpact, positioning, summary } from '../../src/lib/model.mjs';
import { pageHref } from '../../src/lib/links.mjs';
import { KINDS, join, linkTo, vertexKind } from '../../src/lib/routes.mjs';
import { INSTALL, PAGES, plural, roles } from '../../src/lib/site.mjs';
import type { Site } from '../../src/data';
import { LINK, Rich, type Inline } from '../sections/Rich';
import { Card, Grid, P } from '../ui/Card';
import { Icon, type IconName } from '../ui/Icon';
import { Stat } from '../ui/Stat';
import { Copy } from '../sections/Copy.client';
import { scenarioHref, singlePoints, type Link, type Net } from '../sections/what-if';
import { Preview } from './overview/Preview.client';

const CULTURE: [string, string][] = [
  ['One source of truth', 'Every machine is described once, in a private inventory. Configs, diagrams, this site and its README are generated from it; nothing is typed twice.'],
  ['One name per machine', 'Every machine has one name under ZONE that works at home and away.'],
  ['Measured, not remembered', 'A check compares the inventory with the live network and fails on any difference.'],
  ['Consensus first', 'A change starts as a written decision, reviewed by independent models and by the other sessions that run on the same machines.'],
  ['Every script tested', 'Generators and gates run with full line coverage, in CI, on every change.'],
  ['Safe on headless machines', 'A network change on a machine without a screen carries an automatic revert, so a mistake cannot lock it out.'],
  ['Nothing private published', 'This site shows pseudonyms and design only: no addresses, no real names. A leak gate refuses anything else.'],
];

const BUTTON = 'inline-flex items-center justify-center rounded-lg px-5 py-3 text-center text-base font-medium focus:outline-none focus:ring-4';
const PRIMARY = `${BUTTON} bg-primary-700 text-white hover:bg-primary-800 focus:ring-primary-300 dark:bg-primary-600 dark:hover:bg-primary-700 dark:focus:ring-primary-800`;
const SECONDARY = `${BUTTON} border border-gray-300 bg-white text-gray-900 hover:bg-gray-100 focus:ring-gray-100 dark:border-gray-600 dark:bg-gray-800 dark:text-white dark:hover:bg-gray-700 dark:focus:ring-gray-700`;
const DT = 'text-sm text-gray-500 dark:text-gray-400';
const DD = 'text-lg font-semibold text-gray-900 dark:text-white';
const CHIP = 'inline-flex items-center rounded-sm px-2.5 py-0.5 text-xs font-medium';
const TONE = {
  red: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300',
  yellow: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300',
  green: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
  primary: 'bg-primary-100 text-primary-800 dark:bg-primary-900 dark:text-primary-300',
};

type Host = { name: string; role: string; attachment: string; tailnet: boolean };
type Measured = { vantage: string; measured_at: string; tools: Record<string, string>; hosts: { up: boolean; services: unknown[] }[] };
type Part = { id: string; label: string; host: string };
type Tone = keyof typeof TONE;
type Demo = {
  id: string; page: IconName; title: string; what: string; scenario: Inline;
  result: [string, Tone][]; href: string; action: string;
};

// The build label: the commit this page was built from and the date of the measurement it
// carries. A static snapshot, said as such, and linked to the page that shows every measurement.
function BuildLabel({ site }: { site: Site }) {
  const m = site.data.measured as Measured | undefined;
  return (
    <a href={pageHref('measured')} data-build-label
      className="mb-6 inline-flex max-w-full items-center gap-2 rounded-full bg-gray-100 py-1 ps-1 pe-4 text-xs text-gray-700 sm:text-sm hover:bg-gray-200 dark:bg-gray-700 dark:text-white dark:hover:bg-gray-600">
      <span className="hidden rounded-full bg-white px-3 py-1 text-xs font-medium text-gray-900 shadow-xs sm:inline dark:bg-gray-800 dark:text-white">Snapshot</span>
      <span className="ps-3 font-medium sm:ps-0">
        Build <code data-hero-commit>{site.built.commit.slice(0, 7)}</code>
        {' · '}{m ? <>measured <time dateTime={m.measured_at}>{m.measured_at}</time></> : 'nothing measured yet'} (snapshot)
      </span>
      <Icon name="chevron" className="h-4 w-4 shrink-0" />
    </a>
  );
}

// The network what-if: the single loss (a node stopped or a link cut) that cuts off the most.
function networkDemo(site: Site, host: (n: string) => Inline): Demo | null {
  const { data, index } = site;
  const net: Net = { hosts: data.hosts as Net['hosts'], links: data.links as Link[], resolvers: data.dns.resolvers };
  const loss = (x: { impact: { lostInternet: string[]; lostDns: string[] } }) => x.impact.lostInternet.length + x.impact.lostDns.length;
  // A machine stopped or a link between two machines cut: the virtual nodes (the internet, the
  // tailnet) and the links to them are not something a reader's home can lose by itself.
  const isHost = (n: string) => net.hosts.some((h) => h.name === n);
  const real = (x: { removed: { stop: string[]; cut: string[] } }) => x.removed.stop.every(isHost)
    && x.removed.cut.every((id) => id.split('--').every(isHost));
  const worst = singlePoints(net).filter(real).sort((a, b) => loss(b) - loss(a))[0];
  if (!worst) return null;
  const what: Inline = worst.removed.stop.length ? ['Stop ', host(worst.id)] : ['Cut the link ', linkTo(index, 'link', worst.id, worst.id.replace('--', ' ↔ '))];
  return {
    id: 'network', page: 'network', title: 'Stop a node, cut a link',
    what: 'The network lab recomputes how every machine reaches the internet and a resolver.',
    scenario: [what, ': the single loss that cuts off the most.'],
    result: [[worst.impact.lostInternet.length, 'the internet', 'red'], [worst.impact.lostDns.length, 'DNS', 'yellow']]
      .filter(([n]) => n).map(([n, what, tone]) => [`${plural(n as number, 'machine')} lose ${what}`, tone as Tone]),
    href: scenarioHref(worst.removed), action: 'Run this what-if',
  };
}

// The DNS simulator: a machine away from home asks for a LAN-only one with the first resolver down.
function dnsDemo(site: Site, host: (n: string) => Inline): Demo | null {
  const { data } = site;
  const hosts = data.hosts as Host[];
  const away = hosts.find((h) => h.attachment === 'tailnet');
  const lanOnly = hosts.filter((h) => !h.tailnet && !data.dns.resolvers.includes(h.name))
    .sort((a, b) => Number(a.role === 'gateway') - Number(b.role === 'gateway'))[0];
  if (!away || !lanOnly) return null;
  const down: string[] = data.dns.resolvers.slice(0, 1);
  const r = dnsAnswer(data, { client: away.name, target: lanOnly.name, down: down as never[] }) as { resolver: string | null; answer: string; via: string | null; fqdn: string };
  const result: [string, Tone][] = [[r.resolver ? `${r.resolver} answers: ${r.answer}` : r.answer, r.resolver ? 'green' : 'red']];
  if (r.via) result.push([`reached through ${r.via}`, 'primary']);
  return {
    id: 'dns', page: 'dns', title: 'Ask a name, take a resolver down',
    what: 'The DNS simulator answers by view, fails over, and animates the query.',
    scenario: [host(away.name), ', away from home, asks for ', { code: r.fqdn }, ' while ', join(down.map(host), ', '), ' is down.'],
    result, href: pageHref('dns', { client: away.name, target: lanOnly.name, down }), action: 'Run this query',
  };
}

// The observability simulator: break the part whose loss silences the most.
function observabilityDemo(site: Site, host: (n: string) => Inline): Demo | null {
  const p = pipeline(site.data) as { nodes: Part[] };
  const [first] = p.nodes.map((n) => ({ n, i: pipelineImpact(p, n.id) as { silent: string[]; notifiedBy: string } }))
    .sort((a, b) => b.i.silent.length - a.i.silent.length);
  if (!first) return null;
  const { n, i } = first;
  return {
    id: 'observability', page: 'observability', title: 'Break a part of the monitoring',
    what: 'The break-a-part simulator plays, minute by minute, what goes silent and who gets paged.',
    scenario: ['Break ', { b: n.label }, ' on ', host(n.host), ': the part whose loss silences the most.'],
    result: [[`${plural(i.silent.length, 'part')} go silent`, 'yellow'], [`${i.notifiedBy} finds out`, i.notifiedBy === 'nobody' ? 'red' : 'green']],
    href: pageHref('observability', { break: n.id }), action: 'Break it',
  };
}

function Demos({ site }: { site: Site }) {
  const host = (n: string) => linkTo(site.index, vertexKind(site.data, n), n) as Inline;
  const list = [networkDemo, dnsDemo, observabilityDemo].map((f) => f(site, host)).filter((d): d is Demo => d !== null);
  if (!list.length) return null;
  return (
    <section id="demos" aria-labelledby="demos-title" className="scroll-mt-20">
      <div className="mb-4">
        <h2 id="demos-title" className="mb-1 text-2xl font-extrabold tracking-tight text-gray-900 dark:text-white">Try it in your browser</h2>
        <p className="text-gray-500 dark:text-gray-400">Three simulators of this network, computed in your browser from the same public data. Each opens on the scenario below; change anything, and the address keeps it.</p>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {list.map((d) => (
          <article key={d.id} data-demo={d.id} className="flex flex-col rounded-lg bg-white p-4 shadow-sm sm:p-6 dark:bg-gray-800">
            <span className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-primary-100 lg:h-12 lg:w-12 dark:bg-primary-900">
              <Icon name={d.page} className="h-5 w-5 text-primary-600 lg:h-6 lg:w-6 dark:text-primary-300" />
            </span>
            <h3 className="mb-2 text-xl font-bold text-gray-900 dark:text-white">{d.title}</h3>
            <p className="mb-4 text-gray-500 dark:text-gray-400">{d.what}</p>
            <div className="mb-6 rounded-lg border border-gray-200 bg-gray-50 p-4 text-sm dark:border-gray-600 dark:bg-gray-700" data-demo-scenario>
              <p className="mb-3 text-gray-900 dark:text-white"><Rich value={d.scenario} /></p>
              <div className="flex flex-wrap gap-2">
                {d.result.map(([t, tone]) => <span key={t} className={`${CHIP} ${TONE[tone]}`} data-demo-result>{t}</span>)}
              </div>
            </div>
            <a href={d.href} data-demo-open={d.id}
              className="mt-auto inline-flex items-center justify-center rounded-lg bg-primary-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-primary-800 focus:outline-none focus:ring-4 focus:ring-primary-300 dark:bg-primary-600 dark:hover:bg-primary-700 dark:focus:ring-primary-800">
              {d.action} <Icon name="arrowRight" className="ms-2 h-4 w-4" />
            </a>
          </article>
        ))}
      </div>
    </section>
  );
}

// The latest measurement: when, from where, with which tools, and what it found.
function Latest({ site }: { site: Site }) {
  const m = site.data.measured as Measured | undefined;
  if (!m) {
    return <Card title="Latest measurement" id="latest-measurement"><P>Nothing measured is published yet: the export has no measured section.</P></Card>;
  }
  const up = m.hosts.filter((h) => h.up).length;
  const ports = m.hosts.reduce((n, h) => n + h.services.length, 0);
  return (
    <Card title="Latest measurement" id="latest-measurement" subtitle="Measured, not remembered: what the core saw, with its date and its tools.">
      <dl className="mb-4 grid grid-cols-2 gap-4">
        <div><dt className={DT}>Measured on</dt><dd className={DD}><time dateTime={m.measured_at} data-measured-at>{m.measured_at}</time></dd></div>
        <div><dt className={DT}>From</dt><dd className={DD} data-vantage><Rich value={linkTo(site.index, 'host', m.vantage)} /></dd></div>
        <div><dt className={DT}>Answered</dt><dd className={DD} data-up>{up} of {m.hosts.length}</dd></div>
        <div><dt className={DT}>Open ports seen</dt><dd className={DD} data-ports>{ports}</dd></div>
      </dl>
      <p className="mb-4 text-sm text-gray-500 dark:text-gray-400" data-source>
        Source: {Object.entries(m.tools).map(([t, v]) => `${t} ${v}`).join(', ')}, run by <code>just measure</code> on the private side; only public names leave it.
      </p>
      <a href={pageHref('measured')} className={LINK}>Every measurement</a>
    </Card>
  );
}

export function Overview({ site }: { site: Site }) {
  const { data, nav } = site;
  const s = summary(data);
  const pos = positioning(data);
  const tasks = PAGES.filter((p) => p.id !== 'overview');
  const elements = graphElements(data) as { data: { id: string; source?: string } }[];
  return (
    <>
      <section id="hero" className="relative overflow-hidden rounded-lg bg-white shadow-sm dark:bg-gray-800">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-gradient-to-b from-primary-50 to-transparent dark:from-primary-900/40" />
        <div className="relative mx-auto max-w-screen-xl px-4 py-10 text-center lg:px-12 lg:py-16">
          <BuildLabel site={site} />
          <h1 className="mb-4 text-4xl font-extrabold leading-none tracking-tight text-gray-900 md:text-5xl lg:text-6xl dark:text-white" data-hero>
            A home network, kept as code.
          </h1>
          <p className="mx-auto mb-8 max-w-3xl text-lg font-normal text-gray-500 lg:text-xl dark:text-gray-400" data-hero-lead>
            homenet is one owner&apos;s home and lab network of {plural(s.hosts, 'machine')} ({roles(data)}) and {plural(s.links, 'link')}, described once in a private inventory and published here under pseudonyms: measured, explained and queryable, with no server of its own.
          </p>
          <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <a href={pageHref('install')} className={PRIMARY} data-cta="install"><Icon name="install" className="me-2 h-5 w-5" />Install on a machine</a>
            <a href="#demos" className={SECONDARY} data-cta="demos">Try the simulators <Icon name="arrowRight" className="ms-2 h-5 w-5" /></a>
          </div>
          <div className="mx-auto max-w-2xl text-start" id="hero-install">
            <p className="mb-2 text-sm font-medium text-gray-900 dark:text-white">Join a machine with one line. Every step checks first, so it is safe to run again.</p>
            <Copy command={INSTALL} />
          </div>
          <div className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm">
            <a href={pageHref('network')} className={LINK} data-cta="network">Explore the network</a>
            <a href={pageHref('query')} className={LINK} data-cta="query">Ask it in SQL</a>
            <a href={pageHref('agents')} className={LINK} data-cta="agents">For AI agents</a>
          </div>
        </div>
      </section>
      <Demos site={site} />
      <Grid cols="sm:grid-cols-2 xl:grid-cols-4">
        <Stat value={s.hosts} label="machines" href={pageHref('network')} note={`${roles(data)}; ${s.tailnet} of them reachable from anywhere over the tailnet.`} />
        <Stat value={s.resolvers} label="DNS resolvers" href={pageHref('dns')} note={`One name per machine, answered in ${plural(s.views, 'view')}: the LAN address at home, the tailnet address away.`} />
        <Stat value={s.probes} label="probes" href={pageHref('observability')} note={`${plural(s.agents, 'machine')} send their own metrics; ${s.paging} of them may wake someone up.`} />
        <Stat value={s.adrs} label="decisions" href={pageHref('decisions')} note={`Each reviewed in ${plural(s.rounds, 'round')} by independent models and peers; ${s.resolutions} findings acted on.`} />
      </Grid>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="min-w-0 xl:col-span-2">
          <Preview elements={elements} label={`Network graph of ${s.nodes} nodes and ${s.links} links`}
            nodes={elements.filter((e) => !e.data.source).map((e) => e.data.id)} />
        </div>
        <Latest site={site} />
      </div>
      <Card title="What you can do here" subtitle="Every page of the site, each computed from the same public data." id="tasks">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {tasks.map((p) => (
            <a key={p.id} href={pageHref(p.id)} data-task={p.id} className="group flex gap-4 rounded-lg p-3 hover:bg-gray-50 dark:hover:bg-gray-700">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-100 dark:bg-primary-900">
                <Icon name={p.id as IconName} className="h-5 w-5 text-primary-600 dark:text-primary-300" />
              </span>
              <span>
                <span className="mb-1 block text-lg font-bold text-gray-900 group-hover:text-primary-700 dark:text-white dark:group-hover:text-primary-400">{p.title}</span>
                <span className="block text-gray-500 dark:text-gray-400">{p.lead}</span>
              </span>
            </a>
          ))}
        </div>
      </Card>
      <Card title="Everything has its own page">
        <P>Every machine, link, service, alert rule, decision, open port and related project has its own page, derived from the data and linked from every place that names it. Find any of them with the search in the navbar (or press <kbd className="rounded-sm border border-gray-200 bg-gray-100 px-1.5 py-0.5 text-xs font-semibold text-gray-800 dark:border-gray-500 dark:bg-gray-600 dark:text-gray-100">/</kbd> on a keyboard), or ask them all in <a className={LINK} href={pageHref('query')}>SQL</a>.</P>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6" id="catalogue-grid">
          {KINDS.map((k) => (
            <a key={k.kind} href={k.index} data-catalogue-link={k.kind} className="block rounded-lg border border-gray-200 p-3 hover:bg-gray-100 dark:border-gray-700 dark:hover:bg-gray-700">
              <span className="block text-2xl font-bold tabular-nums text-gray-900 dark:text-white">{nav.kinds.find((x) => x.kind === k.kind)!.count}</span>
              <span className="text-sm text-gray-500 dark:text-gray-400">{k.plural}</span>
            </a>
          ))}
        </div>
      </Card>
      {pos.statement ? (
        <Card title="What it is, and what it is not" id="positioning-statement">
          <P>{pos.statement}</P>
          <a href={pageHref('compare')} className="inline-flex items-center rounded-lg p-2 text-sm font-medium text-primary-700 hover:bg-gray-100 dark:text-primary-500 dark:hover:bg-gray-700">
            How it compares <Icon name="chevron" className="ms-1 h-4 w-4" />
          </a>
        </Card>
      ) : null}
      <Card title="The culture">
        <ul className="space-y-3">
          {CULTURE.map(([t, d]) => (
            <li key={t} className="flex gap-3">
              <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-primary-600" />
              <div>
                <span className="font-semibold text-gray-900 dark:text-white">{t}.</span>{' '}
                <span className="text-gray-500 dark:text-gray-400">
                  {d.includes('ZONE') ? <>{d.split('ZONE')[0]}<code>{data.dns.zone}</code>{d.split('ZONE')[1]}</> : d}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
