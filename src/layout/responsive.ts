import type { LayoutElement } from './context.js';
import { itemOptionsOf } from './itemSizing.js';

export type LayoutBreakpoint = readonly [name: string, minimum: number];

const breakpointName = /^[A-Za-z][A-Za-z0-9_-]*$/;
const sizingKeys = [
  'span',
  'weight',
  'width',
  'minWidth',
  'maxWidth',
  'height',
  'minHeight',
  'maxHeight',
] as const;

const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

/** Order valid minimum sizes independently of JSON object member order. */
export function resolveLayoutBreakpoints(value: unknown): LayoutBreakpoint[] {
  if (!record(value)) return [];
  return Object.entries(value)
    .filter(
      (entry): entry is [string, number] =>
        breakpointName.test(entry[0]) &&
        typeof entry[1] === 'number' &&
        Number.isFinite(entry[1]) &&
        entry[1] >= 0,
    )
    .sort(([a, widthA], [b, widthB]) => widthA - widthB || (a < b ? -1 : 1));
}

/** Obtain a presentation-only sizing view. Dispatch the original element. */
export function responsiveLayoutItem<Element extends LayoutElement>(
  element: Element,
  active: readonly LayoutBreakpoint[],
): Element {
  const item = itemOptionsOf(element);
  const overrides = item?.responsive;
  if (!item || !record(overrides)) return element;
  let resolved: typeof item | undefined;
  for (const [name] of active) {
    if (!Object.hasOwn(overrides, name)) continue;
    const entry = overrides[name];
    if (!record(entry)) continue;
    for (const key of sizingKeys) {
      if (!Object.hasOwn(entry, key)) continue;
      const value = entry[key];
      // The normal item sizing pipeline validates dimensions and mode precedence.
      resolved ??= { ...item };
      Object.assign(resolved, { [key]: value });
    }
  }
  return resolved
    ? { ...element, options: { ...element.options, layout: resolved } }
    : element;
}
