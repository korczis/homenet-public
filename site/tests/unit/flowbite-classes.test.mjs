// The Tailwind classes of the flowbite-react components the app imports, without the CLI.
import { describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import * as f from '../../scripts/flowbite-classes.mjs';

describe('flowbite classes', () => {
  it('finds the components the app imports', () => {
    const names = f.importedComponents();
    expect(names).toContain('Sidebar');
    expect(names).toContain('ThemeModeScript');
  });

  it('writes the class list of exactly those components', () => {
    const site = mkdtempSync(join(tmpdir(), 'fb-'));
    mkdirSync(join(site, 'app'));
    mkdirSync(join(site, 'components/x'), { recursive: true });
    writeFileSync(join(site, 'app/page.tsx'), "import { Badge } from 'flowbite-react';\n");
    writeFileSync(join(site, 'components/x/a.tsx'), "import { Badge, Button } from 'flowbite-react';\n");
    writeFileSync(join(site, 'components/x/notes.md'), 'not a source');
    const r = f.writeClassList(site);
    expect(r.components).toEqual(['Badge', 'Button']);
    const classes = JSON.parse(readFileSync(join(site, '.flowbite-react/class-list.json'), 'utf8'));
    expect(classes.length).toBe(r.classes);
    expect(classes.length).toBeGreaterThan(10);
  });
});
