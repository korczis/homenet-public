'use client';
// A Mermaid diagram from a source derived from the data (src/lib/diagrams.mjs). The source is in
// the static markup; the browser draws it with the current theme and draws it again when the
// theme changes. body[data-mermaid] counts the diagrams drawn (the browser tests wait for it).
import { useEffect, useId, useRef } from 'react';
import { isDark, onThemeChange } from './layer.client';

export function Mermaid({ source, label }: { source: string; label: string }) {
  const pre = useRef<HTMLPreElement>(null);
  const uid = `mermaid-${useId().replace(/[^A-Za-z0-9]/g, '')}`;
  useEffect(() => {
    const draw = async () => {
      const mermaid = (await import('mermaid')).default;
      mermaid.initialize({ startOnLoad: false, theme: isDark() ? 'dark' : 'default', securityLevel: 'strict' });
      const { svg } = await mermaid.render(uid, source);
      pre.current!.innerHTML = svg;
      document.body.dataset.mermaid = String(document.querySelectorAll('pre[data-mermaid] svg').length);
    };
    draw();
    return onThemeChange(draw);
  }, [source, uid]);
  return <pre ref={pre} data-mermaid aria-label={label} className="diagram overflow-x-auto text-sm">{source}</pre>;
}
