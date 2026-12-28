import type { LayoutElement } from './context.js';
import { itemOptionsOf } from './itemSizing.js';
import {
  isDimension,
  isPositiveInteger,
  isUsableWeight,
} from './dimensions.js';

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

function applySizingOverride(
  item: NonNullable<ReturnType<typeof itemOptionsOf>>,
  override: Record<string, unknown>,
) {
  const next = { ...item };
  if (
    isDimension(override.width) ||
    isPositiveInteger(override.span) ||
    isUsableWeight(override.weight)
  ) {
    delete next.width;
    delete next.span;
    delete next.weight;
  }
  for (const key of sizingKeys)
    if (Object.hasOwn(override, key))
      Object.assign(next, { [key]: override[key] });
  return next;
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
    if (record(entry) && sizingKeys.some((key) => Object.hasOwn(entry, key)))
      resolved = applySizingOverride(resolved ?? item, entry);
  }
  return resolved
    ? { ...element, options: { ...element.options, layout: resolved } }
    : element;
}
