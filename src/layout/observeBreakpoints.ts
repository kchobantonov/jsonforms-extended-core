import type { LayoutBreakpoint } from './responsive.js';

/** Observe logical content-box size in CSS pixels and publish only breakpoint crossings. */
export function observeLayoutBreakpoints(
  element: Element,
  breakpoints: readonly LayoutBreakpoint[],
  update: (active: readonly LayoutBreakpoint[]) => void,
): () => void {
  const view = element.ownerDocument.defaultView;
  if (!view || !view.ResizeObserver || !breakpoints.length)
    return () => undefined;
  let activeCount = 0;
  let frame: number | undefined;
  const observer = new view.ResizeObserver(([entry]) => {
    if (!entry) return;
    const inline =
      entry.contentBoxSize?.[0]?.inlineSize ??
      (!/^(vertical|sideways)/.test(view.getComputedStyle(element).writingMode)
        ? entry.contentRect.width
        : entry.contentRect.height);
    const next = breakpoints.findIndex(([, minimum]) => inline < minimum);
    const count = next === -1 ? breakpoints.length : next;
    if (frame !== undefined) {
      view.cancelAnimationFrame(frame);
      frame = undefined;
    }
    if (count === activeCount) return;
    // Reflow can change the observed block size. Commit outside observer delivery.
    frame = view.requestAnimationFrame(() => {
      frame = undefined;
      activeCount = count;
      update(breakpoints.slice(0, count));
    });
  });
  observer.observe(element, { box: 'content-box' });
  return () => {
    observer.disconnect();
    if (frame !== undefined) view.cancelAnimationFrame(frame);
  };
}
