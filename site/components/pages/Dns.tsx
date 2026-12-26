// DNS (dns.html): one name per machine, answered differently at home and away; the split-horizon
// simulator (client, name, resolvers down) that animates a query's path and fails over, and the
// conversation as a sequence diagram.
import { dnsSequence } from '../../src/lib/diagrams.mjs';
import { entityFile } from '../../src/lib/links.mjs';
import { join, linkTo } from '../../src/lib/routes.mjs';
import { Rich } from '../sections/Rich';
import { plural } from '../../src/lib/site.mjs';
import type { Site } from '../../src/data';
import { Card, P } from '../ui/Card';
import { Bi } from '../ui/Bi';
import { Mermaid } from '../viz/Mermaid.client';
import { Simulator } from './dns/Simulator.client';

type Host = { name: string; attachment: string; tailnet: boolean };

export function Dns({ site }: { site: Site }) {
  const { data, index } = site;
  const { dns } = data;
  const hosts = (data.hosts as Host[]).map(({ name, attachment, tailnet }) => ({ name, attachment, tailnet }));
  const files = Object.fromEntries(hosts.map((h) => [h.name, entityFile(index, 'host', h.name) as string]));
  const away = hosts.find((h) => h.attachment === 'tailnet') || hosts.find((h) => h.tailnet) || hosts[0];
  return (
    <>
      <Card title="One name, two answers">
        <P><Bi
          cs={<>Každý stroj má jméno pod <code>{dns.zone}</code>, zónou vyhrazenou pro domácí sítě. Dva resolvery ({dns.resolvers.join(' a ')}) běží na Unbound a odpovídají za ně; vše ostatní se přeposílá na {dns.upstream.join(' a ')} přes šifrované DNS.</>}
          en={<>Every machine has a name under <code>{dns.zone}</code>, the zone reserved for home networks. Two resolvers ({dns.resolvers.join(' and ')}) run Unbound and answer for it; everything else is forwarded to {dns.upstream.join(' and ')} over encrypted DNS.</>}
        /></P>
        <P><Bi
          cs={<>Totéž jméno má dvě odpovědi. Doma stroj dostane <em>LAN</em> adresu; venku, přes Tailscale, dostane <em>tailnet</em> adresu. Tomu se říká split-horizon DNS: resolver má {dns.views.length} pohledů (<Rich value={join(dns.views.map((v: string) => linkTo(index, 'dns-view', v)), ', ')} />) a vybírá jeden podle toho, odkud otázka přichází.</>}
          en={<>The same name has two answers. At home a machine gets the <em>LAN</em> address; away, over Tailscale, it gets the <em>tailnet</em> address. This is called split-horizon DNS: the resolver has {plural(dns.views.length, 'view')} (<Rich value={join(dns.views.map((v: string) => linkTo(index, 'dns-view', v)), ', ')} />) and picks one by where the question comes from.</>}
        /></P>
        <P><Bi
          cs={<>Vyzkoušej to níže: vyber stroj, který se ptá, a jméno, na které se ptá, a shoď jeden resolver. Simulátor odpovídá podle pohledu, přepne na další resolver a pojmenuje subnet router, přes který se stroj mimo domov dostane ke stroji dostupnému jen z LAN. Adresa uchová scénář, takže jej lze sdílet.</>}
          en={<>Try it below: pick the machine that asks and the name it asks for, and take a resolver down. The simulator answers by view, fails over to the next resolver, and names the subnet router a machine away from home reaches a LAN-only machine through. The address keeps the scenario, so it can be shared.</>}
        /></P>
      </Card>
      <Simulator hosts={hosts} dns={dns} files={files} client={away.name} target={dns.resolvers[0]} />
      <Card title="The conversation, step by step">
        <Mermaid source={dnsSequence(data)} label="Sequence diagram of a DNS question at home and away" />
      </Card>
    </>
  );
}
