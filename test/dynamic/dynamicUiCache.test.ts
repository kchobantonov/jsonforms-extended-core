import { expect, it, vi } from 'vite-plus/test';
import {
  createDynamicUiCache,
  createDynamicUiMemo,
  createDynamicUiResolver,
} from '../../src/index.js';

interface Element {
  $dynamic?: unknown;
  label?: string;
  elements: { label: string }[];
}
const equal = (left: unknown, right: unknown) =>
  JSON.stringify(left) === JSON.stringify(right);

it('retains equal occurrences and shares unchanged subtrees without retaining old diagnostics', () => {
  const memo = createDynamicUiMemo<Element>(equal);
  const first = memo({
    element: { label: 'Old', elements: [{ label: 'Keep' }, { label: 'Old' }] },
    failures: [],
  });
  const previousChildren = first.element.elements;
  const next = memo({
    element: { label: 'New', elements: [{ label: 'Keep' }, { label: 'New' }] },
    failures: ['new'],
  });
  expect(next.element.elements[0]).toBe(previousChildren[0]);
  expect(next.element.elements[1]).not.toBe(previousChildren[1]);
  const settled = memo({
    element: structuredClone(next.element),
    failures: [],
  });
  expect(settled.element).toBe(next.element);
  expect(settled.failures).toEqual([]);
});

it('reuses only authored inputs within the form and clears unresolved results when expressions become ready', () => {
  let ready = false;
  const resolve = vi.fn((element: Element) => ({ element, failures: [] }));
  const options = { equal, expressionsReady: () => ready, resolve };
  const shared = createDynamicUiCache<Element>();
  const first = createDynamicUiResolver(options, shared);
  const second = createDynamicUiResolver(options, shared);
  const third = createDynamicUiResolver(options, createDynamicUiCache());
  const element: Element = {
    $dynamic: { label: { expression: 'external.label' } },
    elements: [],
  };
  const input = { data: 'one', path: 'summary', external: { label: 'Keep' } };
  const result = first(element, input);
  expect(first(element, { ...input, data: 'two' })).toBe(result);
  expect(second(element, input).element).toBe(result.element);
  expect(resolve).toHaveBeenCalledTimes(1);
  expect(resolve).toHaveBeenCalledWith(element, {
    data: undefined,
    path: '',
    external: input.external,
    trustedFunctions: undefined,
    resourcePolicy: undefined,
  });
  ready = true;
  first(element, input);
  expect(resolve).toHaveBeenCalledTimes(2);
  third(element, input);
  expect(resolve).toHaveBeenCalledTimes(3);
});
