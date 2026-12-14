// Install / join (install.html): the one line that joins a machine with its copy button
// (sections/Copy.client.tsx), the steps walked one at a time beside the installer lines that do
// them (install/Walk.client.tsx), and what the Majordomus hub gives. One column on a phone.
import { installSteps } from '../../src/lib/model.mjs';
import { INSTALL, plural } from '../../src/lib/site.mjs';
import type { Site } from '../../src/data';
import { LINK } from '../sections/Rich';
import { Card, P } from '../ui/Card';
import { Note } from '../ui/Tone';
import { Copy } from '../sections/Copy.client';
import { sourceLines, stepRanges } from './install/lines';
import { Walk, type Step } from './install/Walk.client';

const HUB: [string, string][] = [
  ['A place on the board.', 'Every agent session on the machine announces what it works on, so sessions on different machines do not collide.'],
  ['Work that follows you.', 'Handovers and decisions are published to the hub, so a task started on one machine continues on another.'],
  ['Reviews by peers.', 'A change can ask the sessions that own a service for their verdict before it lands.'],
  ['Heavy work elsewhere.', 'A long build can be offloaded to a bigger machine on the mesh.'],
  ['The same rules everywhere.', 'Every supervised repository carries the same rules and gates, wherever it is checked out.'],
];

export function Install({ site }: { site: Site }) {
  const { data, script } = site;
  const steps = stepRanges(installSteps(script, data) as Omit<Step, 'from' | 'to'>[], script);
  const owners = steps.filter((s) => s.who === 'owner').length;
  const core = data.dns.resolvers[0];
  return (
    <>
      <Card title="Join with one line">
        <P>A machine joins homenet in {plural(steps.length, 'step')}. The script does {plural(steps.filter((s) => s.who === 'script').length, 'step')} on the machine itself; {owners === 1 ? 'the last is the owner\'s' : `the last ${owners} are the owner's`}, because a machine is only part of the network once the inventory describes it. Every step checks first and skips what is already done, so the line is safe to run again.</P>
        <Copy command={INSTALL} />
      </Card>
      {script ? null : <Note tone="yellow">The installer script is not published yet. This page shows it as soon as public/install.sh exists; the steps below are the design it follows.</Note>}
      <Walk steps={steps} lines={script ? sourceLines(script) : null}
        source={<>Served as <a className={LINK} href="install.sh">install.sh</a>; read it before you run it. The lit lines are the chosen step&apos;s.</>} />
      <Card title="Majordomus hosting">
        <P>The {core} server also hosts the shared <a className={LINK} href="https://majordomus.dev">Majordomus</a> mesh hub. It is reachable only over the tailnet, never from the internet.</P>
        <ul className="ms-5 list-disc space-y-2 text-gray-500 dark:text-gray-400" id="hub-gets">
          {HUB.map(([b, t]) => <li key={b}><b className="text-gray-900 dark:text-white">{b}</b> {t}</li>)}
        </ul>
      </Card>
    </>
  );
}
