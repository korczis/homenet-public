// Install / join (install.html): the one line that joins a machine with its copy button
// (sections/Copy.client.tsx), the steps walked one at a time beside the installer lines that do
// them (install/Walk.client.tsx), and what the Majordomus hub gives. One column on a phone.
import { installSteps } from '../../src/lib/model.mjs';
import { INSTALL, plural } from '../../src/lib/site.mjs';
import type { Site } from '../../src/data';
import { Card, P } from '../ui/Card';
import { Bi } from '../ui/Bi';
import { Note } from '../ui/Tone';
import { Copy } from '../sections/Copy.client';
import { sourceLines, stepRanges } from './install/lines';
import { Walk, type Step } from './install/Walk.client';
import { A } from '../ui/Link';

// [boldCs, textCs, boldEn, textEn]
const HUB: [string, string, string, string][] = [
  ['Místo na nástěnce.', 'Každá agentní session na stroji ohlásí, na čem pracuje, aby se session na různých strojích nesrazily.', 'A place on the board.', 'Every agent session on the machine announces what it works on, so sessions on different machines do not collide.'],
  ['Práce, která tě následuje.', 'Předávky a rozhodnutí se publikují do hubu, takže úkol započatý na jednom stroji pokračuje na jiném.', 'Work that follows you.', 'Handovers and decisions are published to the hub, so a task started on one machine continues on another.'],
  ['Posouzení od peerů.', 'Změna si může před přistáním vyžádat verdikt od session, které službu vlastní.', 'Reviews by peers.', 'A change can ask the sessions that own a service for their verdict before it lands.'],
  ['Těžká práce jinde.', 'Dlouhý build lze přesunout na větší stroj v meshi.', 'Heavy work elsewhere.', 'A long build can be offloaded to a bigger machine on the mesh.'],
  ['Stejná pravidla všude.', 'Každý dohlížený repozitář nese tatáž pravidla a brány, ať je checknutý kdekoli.', 'The same rules everywhere.', 'Every supervised repository carries the same rules and gates, wherever it is checked out.'],
];

export function Install({ site }: { site: Site }) {
  const { data, script } = site;
  const steps = stepRanges(installSteps(script, data) as Omit<Step, 'from' | 'to'>[], script);
  const owners = steps.filter((s) => s.who === 'owner').length;
  const core = data.dns.resolvers[0];
  return (
    <>
      <Card title="Join with one line">
        <P><Bi
          cs={<>Stroj se k homenetu připojí v {steps.length} krocích. Skript jich udělá {steps.filter((s) => s.who === 'script').length} na stroji samotném; {owners === 1 ? 'poslední je na vlastníkovi' : `poslední ${owners} jsou na vlastníkovi`}, protože stroj je součástí sítě teprve tehdy, když ho popisuje inventář. Každý krok nejprve zkontroluje a přeskočí, co je už hotové, takže je bezpečné řádek spustit znovu.</>}
          en={<>A machine joins homenet in {plural(steps.length, 'step')}. The script does {plural(steps.filter((s) => s.who === 'script').length, 'step')} on the machine itself; {owners === 1 ? 'the last is the owner\'s' : `the last ${owners} are the owner's`}, because a machine is only part of the network once the inventory describes it. Every step checks first and skips what is already done, so the line is safe to run again.</>}
        /></P>
        <Copy command={INSTALL} />
      </Card>
      {script ? null : <Note tone="yellow"><Bi cs={<>Instalační skript ještě není publikován. Tato stránka ho ukáže, jakmile bude existovat public/install.sh; kroky níže jsou návrh, který následuje.</>} en={<>The installer script is not published yet. This page shows it as soon as public/install.sh exists; the steps below are the design it follows.</>} /></Note>}
      <Walk steps={steps} lines={script ? sourceLines(script) : null}
        source={<Bi cs={<>Servírováno jako <A href="install.sh">install.sh</A>; přečti si ho, než ho spustíš. Zvýrazněné řádky patří zvolenému kroku.</>} en={<>Served as <A href="install.sh">install.sh</A>; read it before you run it. The lit lines are the chosen step&apos;s.</>} />} />
      <Card title="Majordomus hosting">
        <P><Bi
          cs={<>Server {core} také hostuje sdílený <A href="https://majordomus.dev">Majordomus</A> mesh hub. Je dostupný jen přes tailnet, nikdy z internetu.</>}
          en={<>The {core} server also hosts the shared <A href="https://majordomus.dev">Majordomus</A> mesh hub. It is reachable only over the tailnet, never from the internet.</>}
        /></P>
        <ul className="ms-5 list-disc space-y-2 text-gray-500 dark:text-gray-400" id="hub-gets">
          {HUB.map(([bc, tc, be, te]) => <li key={be}><Bi cs={<><b className="text-gray-900 dark:text-white">{bc}</b> {tc}</>} en={<><b className="text-gray-900 dark:text-white">{be}</b> {te}</>} /></li>)}
        </ul>
      </Card>
    </>
  );
}
