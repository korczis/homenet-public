// The gestures of a graph, by the convention of a map: the page keeps its own scrolling (a plain
// wheel, one finger, also one that starts on a card), and Ctrl or Cmd + wheel (a trackpad's pinch
// is one), two fingers, a mouse drag on the background, and the keys + - 0 and the arrows move
// the graph. Cytoscape's own gestures are off, because they cannot tell the two apart. Ported
// from grand-finale (gf-graph.js) and the hub (graph-view.js).
import type { Point } from '../Graph.client';

export type View = { zoomBy: (by: number, at?: Point) => void; panBy: (dx: number, dy: number) => void; fit: () => void };

// A finger that moved further than this was scrolling, not tapping.
const STRAY = 8;
const STEP = 60;
const IN = 1.25;
const KEYS: Record<string, (v: View) => void> = {
  '+': (v) => v.zoomBy(IN), '=': (v) => v.zoomBy(IN), '-': (v) => v.zoomBy(1 / IN), 0: (v) => v.fit(),
  ArrowLeft: (v) => v.panBy(STEP, 0), ArrowRight: (v) => v.panBy(-STEP, 0),
  ArrowUp: (v) => v.panBy(0, STEP), ArrowDown: (v) => v.panBy(0, -STEP),
};

// Cytoscape lets go of the touch it follows: a scroll or a pinch must not end as a tap, and its
// own handler would try to stop a scroll the browser already runs, which is a console error.
const release = () => window.dispatchEvent(new Event('touchcancel'));

// Listens on `el`; the result stops it.
export function gestures(el: HTMLElement, view: View) {
  const off = new AbortController();
  const { signal } = off;
  const held = { signal, passive: false };
  let start: Point = [0, 0];
  let pinch: { mid: Point; apart: number } | null = null;
  let from: Point | null = null;
  const inside = (x: number, y: number): Point => { const r = el.getBoundingClientRect(); return [x - r.left, y - r.top]; };

  el.addEventListener('wheel', (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    // a wheel that counts lines, not pixels, moves about 16 px a line
    view.zoomBy(Math.exp((-e.deltaY * (e.deltaMode ? 16 : 1)) / 300), inside(e.clientX, e.clientY));
  }, held);

  const onTouch = (e: TouchEvent) => {
    const [a, b] = e.touches;
    if (b) {
      // a browser that already scrolls the page refuses to be stopped
      if (e.cancelable) e.preventDefault();
      release();
      const mid = inside((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
      const apart = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (pinch) {
        view.panBy(mid[0] - pinch.mid[0], mid[1] - pinch.mid[1]);
        view.zoomBy(apart / pinch.apart, mid);
      }
      pinch = { mid, apart };
      return;
    }
    pinch = null;
    if (e.type === 'touchstart') start = [a.clientX, a.clientY];
    if (e.type === 'touchmove') {
      // Cytoscape listens on the window and would keep the finger from scrolling the page
      e.stopPropagation();
      if (Math.hypot(a.clientX - start[0], a.clientY - start[1]) > STRAY) release();
    }
  };
  for (const type of ['touchstart', 'touchmove', 'touchend'] as const) el.addEventListener(type, onTouch, held);

  el.addEventListener('pointerdown', (e) => {
    // a touch is handled above, and a press on a card or a button is theirs
    if (e.pointerType !== 'touch' && !e.button && !(e.target as HTMLElement).closest('a, button')) from = [e.clientX, e.clientY];
  }, { signal });
  window.addEventListener('pointermove', (e) => {
    if (!from) return;
    view.panBy(e.clientX - from[0], e.clientY - from[1]);
    from = [e.clientX, e.clientY];
  }, { signal });
  for (const type of ['pointerup', 'pointercancel'] as const) window.addEventListener(type, () => { from = null; }, { signal });

  el.addEventListener('keydown', (e) => {
    const act = KEYS[e.key];
    if (!act || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    act(view);
  }, { signal });

  return () => off.abort();
}
