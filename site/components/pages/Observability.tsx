// Observability (observability.html): what is measured, where it goes, who gets woken up. The
// hero is the "break a part" simulator (observability/Simulator.client.tsx): the pipeline graph,
// what goes silent and when who gets paged. Then every failure at a glance, the alert rules with
// their severity filter, and the charts of what is watched (observability/Charts.client.tsx).
import { alertRules, groupHosts, observability, pipeline, summary } from '../../src/lib/model.mjs';
import { observabilityFlow } from '../../src/lib/diagrams.mjs';
import { pipelineSpec } from '../../src/lib/graph-spec.mjs';
import { withLayouts } from '../../src/lib/graph-layout.mjs';
import type { GraphSpec } from '../viz/Graph.client';
import { fileHref, pageHref } from '../../src/lib/links.mjs';
import { join, KIND, linkTo, SEVERITY_TEXT, SEVERITY_TEXT_CS, SEVERITY_TONE } from '../../src/lib/routes.mjs';
import { A, Rich } from '../sections/Rich';
import { plural } from '../../src/lib/site.mjs';
import type { Site } from '../../src/data';
import { Sections } from '../sections/Sections';
import { Card, P } from '../ui/Card';
import { Bi } from '../ui/Bi';
import { Badge, type ToneName } from '../ui/Tone';
import { Mermaid } from '../viz/Mermaid.client';
import { Alerts } from './observability/Alerts.client';
import { Charts } from './observability/Charts.client';
import { Simulator } from './observability/Simulator.client';
import { TIMING, clock, everyFailure, type Pipeline } from './observability/timeline';

type Rule = { alert: string; group: string; severity: string; text: string };

const tone = (s: string) => ((SEVERITY_TONE as Record<string, ToneName>)[s] || 'gray');

function AlertRules({ site }: { site: Site }) {
  const a = alertRules(site.data) as { rules: Rule[]; severities: string[]; groups: string[]; matrix: number[][] };
  if (!a.rules.length) return null;
  const table = {
    id: 'alerts-table', title: 'The rules', headers: ['Rule', 'Group', 'Severity', 'Summary'], empty: 'No rules.',
    rows: a.rules.map((r) => [linkTo(site.index, 'alert', r.alert), r.group, { badge: r.severity, tone: tone(r.severity), severity: r.severity }, r.text]),
    rowAttrs: a.rules.map((r) => ({ 'data-severity': r.severity })),
  };
  return (
    <>
      <Card title="What raises an alarm">
        <P><Bi
          cs={<>Prometheus vyhodnocuje {a.rules.length} alertovacích pravidel v {a.groups.length} skupinách. Závažnost rozhoduje, kdo se o tom dozví; text, který dorazí na telefon, je krátký souhrn níže, kde ‹machine› je veřejné jméno stroje a nic jiného se nepřidává. Sloupec grafu, nebo výběr závažnosti, filtruje tabulku; adresa uchová volbu.</>}
          en={<>Prometheus evaluates {plural(a.rules.length, 'alert rule')} in {plural(a.groups.length, 'group')}. The severity decides who hears about it; the text that reaches the phone is the short summary below, where ‹machine› is the machine&apos;s public name and nothing else is added. A bar of the chart, or the severity select, filters the table; the address keeps the choice.</>}
        /></P>
        <ul className="space-y-2 text-sm text-gray-500 dark:text-gray-400" id="severity-legend">
          {a.severities.map((s) => (
            <li key={s}><Badge tone={tone(s)}>{s}</Badge> {plural(a.rules.filter((r) => r.severity === s).length, 'rule')}: <Bi cs={(SEVERITY_TEXT_CS as Record<string, string>)[s] || 'bez upozornění'} en={(SEVERITY_TEXT as Record<string, string>)[s] || 'no notification'} /></li>
          ))}
        </ul>
      </Card>
      <Alerts matrix={{ severities: a.severities, groups: a.groups, matrix: a.matrix }} table={table} />
    </>
  );
}

const GROUP_BY: [string, string][] = [['role', 'role'], ['os', 'OS family'], ['arch', 'architecture'], ['attachment', 'attachment']];

export function Observability({ site }: { site: Site }) {
  const { data, index } = site;
  const s = summary(data);
  const p = pipeline(data) as Pipeline;
  const hosts = [...new Set(p.nodes.map((n) => n.host))].filter((h) => data.hosts.some((x: { name: string }) => x.name === h));
  const options: [string, string][] = [...p.nodes.map((n): [string, string] => [n.id, n.label]), ...hosts.map((h): [string, string] => [h, `the whole ${h} machine`])];
  const o = observability(data);
  const roleHref = (r: string) => (linkTo(index, 'role', r) as { link: string }).link;
  const groups = Object.fromEntries(GROUP_BY.map(([by]) => [by, (groupHosts(data, by) as { key: string; value: number }[])
    .map((g) => (by === 'role' ? { ...g, href: roleHref(g.key) } : g))]));
  const coverage = { ...o, roles: o.roles.map((r: string) => ({ key: r, href: roleHref(r) })) };
  // a part opens its service's page, else its machine's, through the one link function
  const partHref = (part: { id: string; host: string }) => [linkTo(index, 'service', part.id), linkTo(index, 'host', part.host)]
    .map((x) => (typeof x === 'string' ? undefined : (x as { link: string }).link)).find(Boolean);
  return (
    <>
      <Card title="Measured, stored, alerted">
        <P><Bi
          cs={<>Jeden server sbírá metriky od {s.agents} agentů a <A href={fileHref(KIND.probe.index)}>{s.probes} blackbox sond</A>, drží je v Prometheu, hodinově je rolluje do TimescaleDB pro reporty a kreslí je v Grafaně. Alerty jdou na telefon přes ntfy, push službu, která nezávisí na domácí síti.</>}
          en={<>One server collects metrics from {plural(s.agents, 'agent')} and <A href={fileHref(KIND.probe.index)}>{plural(s.probes, 'blackbox probe')}</A>, keeps them in Prometheus, rolls them up hourly into TimescaleDB for reports, and draws them in Grafana. Alerts go to a phone through ntfy, a push service that does not depend on the home network.</>}
        /></P>
        <P><Bi
          cs={<>Vzbudit někoho smí jen některé stroje: role {data.monitoring.page_roles.map((r: string, i: number) => <span key={r}>{i ? ', ' : ''}<code>{r}</code></span>)} pážují, pracovní stanice nikdy. Druhý stroj hlídá první a samotnou alertovací pipeline, takže ticho nikdy neznamená „vše v pořádku" omylem.</>}
          en={<>Only some machines may wake someone up: roles {data.monitoring.page_roles.map((r: string, i: number) => <span key={r}>{i ? ', ' : ''}<code>{r}</code></span>)} page, workstations never do. A second machine watches the first, and the alert pipeline itself, so silence never means &quot;all good&quot; by accident.</>}
        /></P>
        <P><Bi
          cs={<>Níže rozbij jakoukoli část, nebo celý stroj, a simulátor ukáže, co ztichne a kdy koho vzbudí. Play spustí hodiny; posuvník jimi pohybuje. Prometheus scrapuje každých {TIMING.scrape} s, Alertmanager čeká {TIMING.groupWait} s, než odešle, a watchdog (<Rich value={join(((data.observability || {}).watchdogs || []).map((w: string) => linkTo(index, 'watchdog', w, `na ${w}`)), ', ')} />) kontroluje každých {TIMING.checkEvery} s a páguje po {TIMING.checkFails} neúspěšných kontrolách nebo {clock(TIMING.silence)} bez heartbeatu; jak dlouho pravidlo drží, než spustí, je na tobě. Klikni na část a přečti si, co dělá; teprve pak popíše své hlídací linky.</>}
          en={<>Below, break any part, or a whole machine, and the simulator shows what goes silent and when who gets paged. Play runs the clock; the slider scrubs it. Prometheus scrapes every {TIMING.scrape} s, Alertmanager waits {TIMING.groupWait} s before it sends, and the watchdog (<Rich value={join(((data.observability || {}).watchdogs || []).map((w: string) => linkTo(index, 'watchdog', w, `on ${w}`)), ', ')} />) checks every {TIMING.checkEvery} s and pages after {TIMING.checkFails} failed checks or {clock(TIMING.silence)} without a heartbeat; how long a rule holds before it fires is yours to choose. Click a part to read what it does; only then does it label its watch lines.</>}
        /></P>
      </Card>
      <Simulator p={p} spec={withLayouts(pipelineSpec(p, { href: partHref })) as GraphSpec} options={options} />
      <Sections specs={[{
        component: 'table', id: 'failures-table', title: 'Every failure at a glance',
        subtitle: `The simulator's answer for each part and machine, with a rule that holds ${clock(TIMING.hold)}.`,
        headers: ['Break', 'Also goes silent', 'Who finds out', 'Paged after', ''], empty: 'No parts.',
        rows: everyFailure(p, options).map((f) => [f.text, String(f.silent), f.notifiedBy, f.pagedAt === null ? 'never' : clock(f.pagedAt), { link: pageHref('observability', { break: f.id }), text: 'simulate' }]),
      }]} />
      <Card title="The same pipeline as a diagram">
        <Mermaid source={observabilityFlow(data)} label="Diagram of the monitoring pipeline" />
      </Card>
      <AlertRules site={site} />
      <Charts groups={groups} by={GROUP_BY} coverage={coverage} />
    </>
  );
}
