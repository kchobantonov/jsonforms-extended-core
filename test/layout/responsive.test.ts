import { expect, it, vi } from 'vite-plus/test';
import { itemSizing } from '../../src/layout/itemSizing.js';
import {
  resolveLayoutBreakpoints,
  responsiveLayoutItem,
} from '../../src/layout/responsive.js';
import { observeLayoutBreakpoints } from '../../src/layout/observeBreakpoints.js';

it('orders named minima and applies a cascading sizing view without changing dispatch identity', () => {
  const breakpoints = resolveLayoutBreakpoints({
    wide: 1000,
    medium: 640,
    alpha: 640,
    invalid: '40rem',
    negative: -1,
    infinite: Infinity,
  });
  expect(breakpoints).toEqual([
    ['alpha', 640],
    ['medium', 640],
    ['wide', 1000],
  ]);
  const child = Object.freeze({
    type: 'Control',
    scope: '#/properties/notes',
    options: Object.freeze({
      layout: Object.freeze({
        span: 12,
        responsive: {
          alpha: { span: 5 },
          medium: { span: 6, minWidth: 200 },
          wide: { span: 8, unknown: 'ignored' },
        },
      }),
    }),
  });
  const base = responsiveLayoutItem(child, []);
  const medium = responsiveLayoutItem(child, breakpoints.slice(0, 2));
  const wide = responsiveLayoutItem(child, breakpoints);
  expect(base).toBe(child);
  expect(medium.options.layout.span).toBe(6);
  expect(wide.options.layout).toMatchObject({ span: 8, minWidth: 200 });
  expect(wide.options.layout).not.toHaveProperty('unknown');
  expect(itemSizing(wide, 'row', 12, 16).style.flex).toContain('66.666');
  expect(child.options.layout.span).toBe(12);
});

it('observes the logical content box and emits only when a breakpoint changes', () => {
  let receive!: ResizeObserverCallback;
  const observe = vi.fn();
  const disconnect = vi.fn();
  let pending: FrameRequestCallback | undefined;
  const flushFrame = () => {
    const deliver = pending;
    pending = undefined;
    deliver?.(0);
  };
  const cancelAnimationFrame = vi.fn(() => {
    pending = undefined;
  });
  class Observer {
    constructor(cb: ResizeObserverCallback) {
      receive = cb;
    }
    observe = observe;
    disconnect = disconnect;
  }
  const target = {
    ownerDocument: {
      defaultView: {
        ResizeObserver: Observer,
        requestAnimationFrame: (deliver: FrameRequestCallback) => {
          pending = deliver;
          return 1;
        },
        cancelAnimationFrame,
        getComputedStyle: () => ({ writingMode: 'vertical-rl' }),
      },
    },
  } as unknown as Element;
  const notify = vi.fn();
  const cleanup = observeLayoutBreakpoints(
    target,
    [
      ['medium', 640],
      ['wide', 1000],
    ],
    notify,
  );
  expect(observe).toHaveBeenCalledWith(target, { box: 'content-box' });
  const resize = (inline?: number, height = 600) =>
    receive(
      [
        {
          contentBoxSize: inline === undefined ? [] : [{ inlineSize: inline }],
          contentRect: { width: 1300, height },
        } as unknown as ResizeObserverEntry,
      ],
      {} as ResizeObserver,
    );
  resize(639.9);
  expect(notify).not.toHaveBeenCalled();
  resize(640);
  expect(notify).not.toHaveBeenCalled();
  resize(641);
  flushFrame();
  resize(undefined, 1000);
  flushFrame();
  resize(639);
  flushFrame();
  expect(notify.mock.calls).toEqual([
    [[['medium', 640]]],
    [
      [
        ['medium', 640],
        ['wide', 1000],
      ],
    ],
    [[]],
  ]);
  resize(640);
  cleanup();
  flushFrame();
  expect(notify).toHaveBeenCalledTimes(3);
  expect(cancelAnimationFrame).toHaveBeenCalledTimes(2);
  expect(disconnect).toHaveBeenCalledOnce();
});
