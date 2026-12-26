'use client';
// The maximizable frame around every visual (the layer's job, never a chart's): a Pro card with
// a toolbar (title, the view's parameters, maximize) and the box the visual draws into.
// Maximize fills the viewport and makes everything else inert; Escape restores and returns focus;
// ?max=<id> deep-links a maximized frame. The visual redraws to its box (ResizeObserver).
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Icon } from '../ui/Icon';
import { getState, setState } from './url-state.client';
import { Button } from '../ui/Button';

function setInert(section: HTMLElement, on: boolean) {
  for (let node: HTMLElement = section; node.parentElement && node !== document.body; node = node.parentElement) {
    for (const sib of node.parentElement.children) {
      if (sib !== node && sib.id !== 'frame-backdrop' && sib.tagName !== 'SCRIPT') sib.toggleAttribute('inert', on);
    }
  }
}

export function Frame({ id, title, label, height = 'h-[28rem]', controls, boxRef, children, boxProps }: {
  id: string; title: string; label: string; height?: string; controls?: ReactNode;
  boxRef?: RefObject<HTMLDivElement | null>; children?: ReactNode; boxProps?: Record<string, string>;
}) {
  const [max, setMax] = useState(false);
  const section = useRef<HTMLElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const maximize = useCallback((on: boolean) => {
    setMax(on);
    setInert(section.current!, on);
    document.getElementById('frame-backdrop')!.classList.toggle('hidden', !on);
    document.body.classList.toggle('overflow-hidden', on);
    setState({ max: on ? id : '' }, { max: '' });
    button.current!.focus();
  }, [id]);
  useEffect(() => {
    if (getState({ max: '' }).max === id) maximize(true);
  }, [id, maximize]);
  useEffect(() => {
    if (!max) return undefined;
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') maximize(false); };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [max, maximize]);
  return (
    <section ref={section} id={`frame-${id}`} data-frame={id}
      className={`viz-frame @container rounded-lg bg-white p-4 shadow-sm sm:p-6 dark:bg-gray-800${max ? ' viz-max' : ''}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-xl font-bold leading-none text-gray-900 dark:text-white">{title}</h3>
        <div className="flex flex-wrap items-center gap-2">
          {controls}
          <Button ref={button} variant="icon" size="icon" data-maximize={id} aria-pressed={max} aria-label={`Zvětšit ${title} / Maximize ${title}`}
            title="Zvětšit (Escape obnoví) / Maximize (Escape restores)" onClick={() => maximize(!max)}>
            <Icon name="expand" className="h-5 w-5" />
          </Button>
        </div>
      </div>
      <div ref={boxRef} id={id} role={children ? 'group' : 'img'} aria-label={label} className={`viz-box w-full ${height}`} {...boxProps}>
        {children}
      </div>
    </section>
  );
}
