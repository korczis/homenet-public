// Mount one ECharts chart into a frame's box through the layer: build the option from the
// theme, redraw when the theme or the inputs change, and open the page of a clicked mark (a
// data item with an `href`). ECharts is loaded by the first chart (layer.client.ts), so the
// chart appears once it is; an effect cleaned up before then disposes the chart it gets.
// Returns nothing; the chart is at window.__charts[box.id].
import { useEffect, useState, type DependencyList, type RefObject } from 'react';
import { ecInit, onThemeChange, theme, track, type Chart, type EChartsOption, type Theme } from './layer.client';

type Click = (data: Record<string, unknown>, chart: Chart) => void;

// The default click: a mark with a page opens it; any other mark does nothing.
export const openHref: Click = (data) => {
  if (typeof data.href === 'string') location.href = data.href;
};

export function useEChart(box: RefObject<HTMLDivElement | null>, build: (t: Theme) => object, deps: DependencyList, onClick: Click = openHref) {
  const [version, setVersion] = useState(0);
  useEffect(() => onThemeChange(() => setVersion((v) => v + 1)), []);
  useEffect(() => {
    let gone = false;
    let chart: Chart | undefined;
    track(ecInit(box.current).then((c) => {
      if (gone) { c.dispose(); return; }
      chart = c;
      c.setOption(build(theme()) as EChartsOption);
      c.on('click', (p) => onClick(p.data as Record<string, unknown>, c));
    }));
    return () => { gone = true; chart?.dispose(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, ...deps]);
}
