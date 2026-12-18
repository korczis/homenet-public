// Mount one Cytoscape graph into a frame's box: the shared style, a layout, Ctrl + wheel zoom (a
// plain wheel scrolls the page), a refit when the box resizes (maximize, restore), a restyle when
// the theme changes, and a test handle at window.__graphs[box.id]. Cytoscape is loaded with
// import() when the first graph of the page mounts, so a page without a graph never downloads
// it. Returns the instance once mounted (null before), so the view can add its own handlers and
// classes.
import type cytoscape from 'cytoscape';
import { useEffect, useState, type RefObject } from 'react';
import { graphStyle } from './graph';
import { onThemeChange, theme, track } from './layer.client';

declare global {
  // every graph of the page by its box id: a Cytoscape core here, a renderer-neutral handle from
  // Graph.client.tsx (flow/FlowGraph.client.tsx GraphHandle); tests tell them apart by `library`
  interface Window { __graphs?: Record<string, unknown> }
}

let loading: Promise<typeof cytoscape> | undefined;
export const loadCytoscape = () => (loading ??= import('cytoscape').then((m) => m.default));

export function useGraph(box: RefObject<HTMLDivElement | null>, elements: cytoscape.ElementDefinition[], layout: cytoscape.LayoutOptions) {
  const [cy, setCy] = useState<cytoscape.Core | null>(null);
  useEffect(() => {
    const el = box.current!;
    let stop = () => {};
    let gone = false;
    track(loadCytoscape().then((cytoscape) => {
      if (gone) return;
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
      stop = () => { unwatch(); resize.disconnect(); el.removeEventListener('wheel', wheel); g.destroy(); };
    }));
    return () => { gone = true; stop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return cy;
}
