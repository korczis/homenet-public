// Overview (index.html), the landing page, in the Flowbite Pro marketing style. The hero is the
// page's h1 (the page renders without the shell's PageHeader): an honest build label (the commit
// and the date of the measurement this snapshot carries), what homenet is in one sentence, and
// the install line with its copy button as the primary call to action. Then the three hands-on
// demos, each with a scenario derived from the data and a deep link that opens it (the network
// what-if, the DNS simulator, the observability break-a-part), the four numbers, the network
// preview beside the latest measurement, what a reader can do here (one card per story page of
// the route table), the map of every catalogue, the positioning and the culture.
import { dnsAnswer, pipeline, pipelineImpact, positioning, summary } from '../../src/lib/model.mjs';
import { graphSpec } from '../../src/lib/graph-spec.mjs';
import { withLayouts } from '../../src/lib/graph-layout.mjs';
import { pageHref } from '../../src/lib/links.mjs';
import { KIND, KINDS, RELATION_KINDS, hubs, join, linkTo, vertexKind } from '../../src/lib/routes.mjs';
import { INSTALL, PAGES, plural, roles } from '../../src/lib/site.mjs';
import type { Site } from '../../src/data';
import { Rich, type Inline } from '../sections/Rich';
import { Card, Grid, P } from '../ui/Card';
import { Bi, BiInline } from '../ui/Bi';
import { Icon, type IconName } from '../ui/Icon';
import { Stat } from '../ui/Stat';
import { Copy } from '../sections/Copy.client';
import { scenarioHref, singlePoints, type Link, type Net } from '../sections/what-if';
import { Preview } from './overview/Preview.client';
import { A } from '../ui/Link';
import { ButtonLink } from '../ui/Button';
import { Badge } from '../ui/Tone';

// [titleCs, descCs, titleEn, descEn]; ZONE is replaced with the DNS zone in both languages.
const CULTURE: [string, string, string, string][] = [
  ['Jeden zdroj pravdy', 'Každý stroj je popsán jednou, v soukromém inventáři. Konfigurace, diagramy, tento web i jeho README se z něj generují; nic se nepíše dvakrát.', 'One source of truth', 'Every machine is described once, in a private inventory. Configs, diagrams, this site and its README are generated from it; nothing is typed twice.'],
  ['Jedno jméno na stroj', 'Každý stroj má jedno jméno pod ZONE, které funguje doma i venku.', 'One name per machine', 'Every machine has one name under ZONE that works at home and away.'],
  ['Měřeno, ne pamatováno', 'Kontrola porovná inventář s živou sítí a selže při jakémkoli rozdílu.', 'Measured, not remembered', 'A check compares the inventory with the live network and fails on any difference.'],
  ['Nejdřív konsenzus', 'Změna začíná jako písemné rozhodnutí, posouzené nezávislými modely a ostatními session běžícími na týchž strojích.', 'Consensus first', 'A change starts as a written decision, reviewed by independent models and by the other sessions that run on the same machines.'],
  ['Každý skript otestován', 'Generátory a brány běží s plným pokrytím řádků, v CI, při každé změně.', 'Every script tested', 'Generators and gates run with full line coverage, in CI, on every change.'],
  ['Funguje offline', 'Po první návštěvě si web ponechá stránky, data i SQL engine v prohlížeči, takže odpovídá bez sítě; otevřená stránka oznámí, když je venku novější build.', 'Works offline', 'Once visited, this site keeps its pages, its data and its SQL engine in the browser, so it answers without a network; an open page says when a newer build is out.'],
  ['Bezpečné na bezhlavých strojích', 'Síťová změna na stroji bez obrazovky nese automatický revert, takže ho chyba nemůže uzamknout.', 'Safe on headless machines', 'A network change on a machine without a screen carries an automatic revert, so a mistake cannot lock it out.'],
  ['Nic soukromého se nepublikuje', 'Tento web ukazuje jen pseudonymy a design: žádné adresy, žádná skutečná jména. Leak gate odmítne cokoli jiného.', 'Nothing private published', 'This site shows pseudonyms and design only: no addresses, no real names. A leak gate refuses anything else.'],
];

const DT = 'text-sm text-gray-500 dark:text-gray-400';
const DD = 'text-lg font-semibold text-gray-900 dark:text-white';

type Host = { name: string; role: string; attachment: string; tailnet: boolean };
type Measured = { vantage: string; measured_at: string; tools: Record<string, string>; hosts: { up: boolean; services: unknown[] }[] };
type Part = { id: string; label: string; host: string };
// A kind's label inside a sentence: lowercase, an acronym kept (DNS view).
const lower = (k: { label: string }) => k.label.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());

type Tone = 'red' | 'yellow' | 'green' | 'primary';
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
        <h2 id="demos-title" className="mb-1 text-balance text-2xl font-extrabold tracking-tight text-gray-900 dark:text-white">Try it in your browser</h2>
        <p className="text-gray-500 dark:text-gray-400"><Bi cs={<>Tři simulátory této sítě, spočítané v tvém prohlížeči z týchž veřejných dat. Každý se otevře na scénáři níže; změň cokoli a adresa to uchová.</>} en={<>Three simulators of this network, computed in your browser from the same public data. Each opens on the scenario below; change anything, and the address keeps it.</>} /></p>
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
                {d.result.map(([t, tone]) => <span key={t} data-demo-result><Badge tone={tone}>{t}</Badge></span>)}
              </div>
            </div>
            <ButtonLink href={d.href} data-demo-open={d.id} size="md" className="mt-auto">
              {d.action} <Icon name="arrowRight" className="ms-2 h-4 w-4" />
            </ButtonLink>
          </article>
        ))}
      </div>
    </section>
  );
}

// The vocabulary behind the network: the glossary, the rules and the recipes, each with its count
// and its most connected entries (hubs of its relation graph), so the landing page promotes what
// the data holds, never a typed list.
function Vocabulary({ site }: { site: Site }) {
  const { data, index, nav } = site;
  const cols = (RELATION_KINDS as string[]).map((kind) => ({ k: KIND[kind], top: hubs(data, index, kind) as { id: string; name: string; href: string; degree: number }[] }))
    .filter((c) => c.top.length);
  if (!cols.length) return null;
  return (
    <section id="vocabulary" aria-labelledby="vocabulary-title" className="scroll-mt-20">
      <div className="mb-4">
        <h2 id="vocabulary-title" className="mb-1 text-balance text-2xl font-extrabold tracking-tight text-gray-900 dark:text-white">The words, the rules and the commands</h2>
        <p className="max-w-3xl text-pretty text-gray-500 dark:text-gray-400"><Bi cs={<>Každý termín je definován jednou, každé pravidlo, které worker následuje, je publikováno a každý krok běží jako jeden recipe. Každý má vlastní stránku a graf, jak spolu souvisejí; toto jsou nejpropojenější.</>} en={<>Every term is defined once, every rule a worker follows is published, and every step runs as one recipe. Each has its own page and a graph of how they relate; these are the most connected.</>} /></p>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {cols.map(({ k, top }) => (
          <article key={k.kind} data-vocabulary={k.kind} className="flex flex-col rounded-lg bg-white p-4 shadow-sm sm:p-6 dark:bg-gray-800">
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white">{k.plural}</h3>
              <span className="text-3xl font-extrabold tabular-nums text-primary-700 dark:text-primary-400" data-vocabulary-count>{nav.kinds.find((x) => x.kind === k.kind)!.count}</span>
            </div>
            <p className="mb-4 text-pretty text-gray-500 dark:text-gray-400"><Bi cs={k.leadCs} en={k.lead} /></p>
            <ul className="mb-6 space-y-1">
              {top.map((t) => (
                <li key={t.id}>
                  <a href={t.href} data-vocabulary-hub className="flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 py-2 hover:bg-gray-50 dark:hover:bg-gray-700">
                    <span className={k.kind === 'term' ? 'font-medium text-gray-900 dark:text-white' : 'font-mono text-sm font-medium text-gray-900 dark:text-white'}>{k.kind === 'recipe' ? `just ${t.name}` : t.name}</span>
                    <span className="shrink-0 text-sm tabular-nums text-gray-500 dark:text-gray-400">{plural(t.degree, 'link')}</span>
                  </a>
                </li>
              ))}
            </ul>
            <ButtonLink href={k.index} variant="alternative" size="md" className="mt-auto" data-vocabulary-open={k.kind}>
              <BiInline cs={`${k.pluralCs} a jejich graf`} en={`Every ${k.label.toLowerCase()} and its graph`} /> <Icon name="arrowRight" className="ms-2 h-4 w-4" />
            </ButtonLink>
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
    <Card title="Poslední měření / Latest measurement" id="latest-measurement" subtitle={<Bi cs="Měřeno, ne zapamatováno: co jádro vidělo, s datem a nástroji." en="Measured, not remembered: what the core saw, with its date and its tools." />}>
      <dl className="mb-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div><dt className={DT}><BiInline cs="Měřeno dne" en="Measured on" /></dt><dd className={DD}><time dateTime={m.measured_at} data-measured-at>{m.measured_at}</time></dd></div>
        <div><dt className={DT}><BiInline cs="Odkud" en="From" /></dt><dd className={DD} data-vantage><Rich value={linkTo(site.index, 'host', m.vantage)} /></dd></div>
        <div><dt className={DT}><BiInline cs="Odpovědělo" en="Answered" /></dt><dd className={DD} data-up>{up} of {m.hosts.length}</dd></div>
        <div><dt className={DT}><BiInline cs="Otevřených portů" en="Open ports seen" /></dt><dd className={DD} data-ports>{ports}</dd></div>
      </dl>
      <p className="mb-4 text-sm text-gray-500 dark:text-gray-400" data-source>
        <Bi
          cs={<>Zdroj: {Object.entries(m.tools).map(([t, v]) => `${t} ${v}`).join(', ')}, spuštěno <code>just measure</code> na soukromé straně; ven jdou jen veřejná jména.</>}
          en={<>Source: {Object.entries(m.tools).map(([t, v]) => `${t} ${v}`).join(', ')}, run by <code>just measure</code> on the private side; only public names leave it.</>}
        />
      </p>
      <A href={pageHref('measured')}><BiInline cs="Každé měření" en="Every measurement" /></A>
    </Card>
  );
}

// A "cs / en" string (a page title or lead from site.mjs) rendered as two tagged language spans, so
// the bilingual gate reads it as Czech and English even when a half is under six letters (DNS, Síť).
// A string with no separator is a proper noun (DNS, API & MCP): set aside, English on purpose.
function BiSlash({ text }: { text: string }) {
  const i = text.indexOf(' / ');
  if (i < 0) return <span data-lang-aside>{text}</span>;
  return <><span lang="cs">{text.slice(0, i)}</span>{' / '}<span lang="en" className="text-gray-500 dark:text-gray-400">{text.slice(i + 3)}</span></>;
}

export function Overview({ site }: { site: Site }) {
  const { data, nav } = site;
  const s = summary(data);
  const pos = positioning(data);
  const tasks = PAGES.filter((p) => p.id !== 'overview');
  // the network as the viz layer's GraphSpec; a node opens the Network page focused on it
  const spec = withLayouts(graphSpec(data, { href: (name: string) => pageHref('network', { node: name }) }));
  return (
    <>
      <section id="hero" className="relative overflow-hidden rounded-lg bg-white shadow-sm dark:bg-gray-800">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-gradient-to-b from-primary-50 to-transparent dark:from-primary-900/40" />
        <div className="relative mx-auto max-w-screen-xl px-4 py-10 text-center lg:px-12 lg:py-16">
          <BuildLabel site={site} />
          <h1 className="mb-4 text-balance text-4xl font-extrabold leading-none tracking-tight text-gray-900 md:text-5xl lg:text-6xl dark:text-white" data-hero>
            A home network, kept as code.
          </h1>
          <p className="mx-auto mb-8 max-w-3xl text-pretty text-lg font-normal text-gray-500 lg:text-xl dark:text-gray-400" data-hero-lead>
            <Bi
              cs={<>homenet je domácí a laboratorní síť jednoho vlastníka o {plural(s.hosts, 'machine')} ({roles(data)}) a {plural(s.links, 'link')}, popsaná jednou v soukromém inventáři a publikovaná zde pod pseudonymy: měřená, vysvětlená a dotazovatelná, bez vlastního serveru.</>}
              en={<>homenet is one owner&apos;s home and lab network of {plural(s.hosts, 'machine')} ({roles(data)}) and {plural(s.links, 'link')}, described once in a private inventory and published here under pseudonyms: measured, explained and queryable, with no server of its own.</>}
            />
          </p>
          <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <ButtonLink href={pageHref('install')} size="lg" data-cta="install"><Icon name="install" className="me-2 h-5 w-5" /><BiInline cs="Nainstaluj na stroj" en="Install on a machine" muted={false} /></ButtonLink>
            <ButtonLink href="#demos" variant="alternative" size="lg" data-cta="demos"><BiInline cs="Vyzkoušej simulátory" en="Try the simulators" /> <Icon name="arrowRight" className="ms-2 h-5 w-5" /></ButtonLink>
          </div>
          <div className="mx-auto max-w-2xl text-start" id="hero-install">
            <p className="mb-2 text-sm font-medium text-gray-900 dark:text-white"><Bi cs={<>Připoj stroj jedním řádkem. Každý krok nejprve zkontroluje, takže je bezpečné ho spustit znovu.</>} en={<>Join a machine with one line. Every step checks first, so it is safe to run again.</>} /></p>
            <Copy command={INSTALL} />
          </div>
          <div className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm">
            <A href={pageHref('network')} data-cta="network"><BiInline cs="Prozkoumej síť" en="Explore the network" /></A>
            <A href={pageHref('query')} data-cta="query"><BiInline cs="Zeptej se v SQL" en="Ask it in SQL" /></A>
            <A href={pageHref('agents')} data-cta="agents"><BiInline cs="Pro AI agenty" en="For AI agents" /></A>
            <A href={pageHref('features')} data-cta="features"><BiInline cs="Každá funkce, prokázaná" en="Every feature, proven" /></A>
          </div>
        </div>
      </section>
      <Demos site={site} />
      <Vocabulary site={site} />
      <Grid cols="sm:grid-cols-2 xl:grid-cols-4">
        <Stat value={s.hosts} label={<BiInline cs="strojů" en="machines" />} href={pageHref('network')} note={<Bi cs={<><span data-lang-aside>{roles(data)}</span>; {s.tailnet} z nich dosažitelných odkudkoli přes tailnet.</>} en={<><span data-lang-aside>{roles(data)}</span>; {s.tailnet} of them reachable from anywhere over the tailnet.</>} />} />
        <Stat value={s.resolvers} label={<BiInline cs="DNS resolverů" en="DNS resolvers" />} href={pageHref('dns')} note={<Bi cs={`Jedno jméno na stroj, zodpovězené v ${plural(s.views, 'view')}: doma LAN adresa, venku tailnet adresa.`} en={`One name per machine, answered in ${plural(s.views, 'view')}: the LAN address at home, the tailnet address away.`} />} />
        <Stat value={s.probes} label={<BiInline cs="sond" en="probes" />} href={pageHref('observability')} note={<Bi cs={`${plural(s.agents, 'machine')} posílá vlastní metriky; ${s.paging} z nich může někoho vzbudit.`} en={`${plural(s.agents, 'machine')} send their own metrics; ${s.paging} of them may wake someone up.`} />} />
        <Stat value={s.adrs} label={<BiInline cs="rozhodnutí" en="decisions" />} href={pageHref('decisions')} note={<Bi cs={`${plural(s.rounds, 'consensus round')} s nezávislými modely a peery; ${s.resolutions} nálezů vyřešeno.`} en={`${plural(s.rounds, 'consensus round')} held with independent models and peers; ${s.resolutions} findings acted on.`} />} />
      </Grid>
      <Preview spec={spec} label={`Network graph of ${s.nodes} nodes and ${s.links} links`} />
      <Latest site={site} />
      <Card title="Co tu můžeš dělat / What you can do here" subtitle={<Bi cs="Každá stránka webu, každá spočítaná z týchž veřejných dat." en="Every page of the site, each computed from the same public data." />} id="tasks">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {tasks.map((p) => (
            <a key={p.id} href={pageHref(p.id)} data-task={p.id} className="group flex gap-4 rounded-lg p-3 hover:bg-gray-50 dark:hover:bg-gray-700">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-100 dark:bg-primary-900">
                <Icon name={p.id as IconName} className="h-5 w-5 text-primary-600 dark:text-primary-300" />
              </span>
              <span>
                <span className="mb-1 block text-lg font-bold text-gray-900 group-hover:text-primary-700 dark:text-white dark:group-hover:text-primary-400"><BiSlash text={p.title} /></span>
                <span className="block text-gray-500 dark:text-gray-400"><BiSlash text={p.lead} /></span>
              </span>
            </a>
          ))}
        </div>
      </Card>
      <Card title="Everything has its own page">
        <P><Bi
          cs={<>Každý {KINDS.slice(0, -1).map(lower).join(', ')} a {lower(KINDS[KINDS.length - 1])} má vlastní stránku, odvozenou z dat a odkazovanou z každého místa, které ho jmenuje. Najdi kterýkoli z nich vyhledáváním v navigaci (nebo stiskni <kbd className="rounded-sm border border-gray-200 bg-gray-100 px-1.5 py-0.5 text-xs font-semibold text-gray-800 dark:border-gray-500 dark:bg-gray-600 dark:text-gray-100">/</kbd> na klávesnici), nebo se na všechny zeptej v <A href={pageHref('query')}>SQL</A>.</>}
          en={<>Every {KINDS.slice(0, -1).map(lower).join(', ')} and {lower(KINDS[KINDS.length - 1])} has its own page, derived from the data and linked from every place that names it. Find any of them with the search in the navbar (or press <kbd className="rounded-sm border border-gray-200 bg-gray-100 px-1.5 py-0.5 text-xs font-semibold text-gray-800 dark:border-gray-500 dark:bg-gray-600 dark:text-gray-100">/</kbd> on a keyboard), or ask them all in <A href={pageHref('query')}>SQL</A>.</>}
        /></P>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6" id="catalogue-grid">
          {KINDS.map((k) => (
            <a key={k.kind} href={k.index} data-catalogue-link={k.kind} className="block rounded-lg border border-gray-200 p-3 hover:bg-gray-100 dark:border-gray-700 dark:hover:bg-gray-700">
              <span className="block text-2xl font-bold tabular-nums text-gray-900 dark:text-white">{nav.kinds.find((x) => x.kind === k.kind)!.count}</span>
              <span className="text-sm text-gray-500 dark:text-gray-400"><BiInline cs={k.pluralCs} en={k.plural} /></span>
            </a>
          ))}
        </div>
      </Card>
      {pos.statement ? (
        <Card title="Co to je a co to není / What it is, and what it is not" id="positioning-statement">
          {/* The positioning statement is generated review data (English on purpose); set it aside. */}
          <P><span data-lang-aside>{pos.statement}</span></P>
          <a href={pageHref('compare')} className="inline-flex items-center rounded-lg p-2 text-sm font-medium text-primary-700 hover:bg-gray-100 dark:text-primary-300 dark:hover:bg-gray-700">
            <BiInline cs="Jak obstojí" en="How it compares" /> <Icon name="chevron" className="ms-1 h-4 w-4" />
          </a>
        </Card>
      ) : null}
      <Card title="The culture">
        <ul className="space-y-3">
          {CULTURE.map(([tc, dc, te, de]) => (
            <li key={te} className="flex gap-3">
              <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-primary-600" />
              <div>
                <Bi
                  cs={<><span className="font-semibold text-gray-900 dark:text-white">{tc}.</span>{' '}<span className="text-gray-500 dark:text-gray-400">{dc.includes('ZONE') ? <>{dc.split('ZONE')[0]}<code>{data.dns.zone}</code>{dc.split('ZONE')[1]}</> : dc}</span></>}
                  en={<><span className="font-semibold text-gray-900 dark:text-white">{te}.</span>{' '}<span className="text-gray-500 dark:text-gray-400">{de.includes('ZONE') ? <>{de.split('ZONE')[0]}<code>{data.dns.zone}</code>{de.split('ZONE')[1]}</> : de}</span></>}
                />
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
