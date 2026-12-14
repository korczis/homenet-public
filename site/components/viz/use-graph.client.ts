// Mount one Cytoscape graph into a frame's box: the shared style, a layout, Ctrl + wheel zoom (a
// plain wheel scrolls the page), a refit when the box resizes (maximize, restore), a restyle when
// the theme changes, and a test handle at window.__graphs[box.id]. Returns the instance once
// mounted, so the view can add its own handlers and classes.
import cytoscape from 'cytoscape';
import { useEffect, useState, type RefObject } from 'react';
import { graphStyle } from './graph';
import { onThemeChange, theme } from './layer.client';

declare global {
  interface Window { __graphs?: Record<string, cytoscape.Core> }
}

export function useGraph(box: RefObject<HTMLDivElement | null>, elements: cytoscape.ElementDefinition[], layout: cytoscape.LayoutOptions) {
  const [cy, setCy] = useState<cytoscape.Core | null>(null);
  useEffect(() => {
    const el = box.current!;
    const g = cytoscape({
      container: el, elements, layout, style: graphStyle(theme()) as cytoscape.StylesheetJson,
      userZoomingEnabled: false, boxSelectionEnabled: false,
    });
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      g.zoom({ level: g.zoom() * (e.deltaY < 0 ? 1.1 : 0.9), renderedPosition: { x: e.offsetX, y: e.offsetY } });
    };
    el.addEventListener('wheel', wheel, { passive: false });
    const resize = new ResizeObserver(() => { g.resize(); g.fit(undefined, 30); });
    resize.observe(el);
    const unwatch = onThemeChange(() => g.style(graphStyle(theme()) as cytoscape.StylesheetJson));
    window.__graphs = { ...window.__graphs, [el.id]: g };
    setCy(g);
    return () => { unwatch(); resize.disconnect(); el.removeEventListener('wheel', wheel); g.destroy(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return cy;
}
