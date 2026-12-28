import type { LayoutElement } from './context.js';
import type { LayoutDirection } from './sizingTypes.js';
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

// Keep portable checks available in SSR and non-browser consumers.
const literalLength =
  /^\+?(?:\d*\.\d+|\d+\.?\d*)(?:e[+-]?\d+)?(?:%|px|pt|pc|cm|mm|in|q|(?:r)?(?:em|ex|ch|cap|ic|lh)|(?:s|l|d)?v(?:w|h|i|b|min|max)|cq(?:w|h|i|b|min|max))$/i;
const sizingKeyword =
  /^(?:auto|none|min-content|max-content|fit-content|stretch|contain|inherit|initial|revert(?:-layer)?|unset|0)$/i;
const sizingFunction =
  /^(?:calc|min|max|clamp|fit-content|var|env|anchor-size)\(.+\)$/is;

function validSizing(key: (typeof sizingKeys)[number], value: unknown) {
  if (key === 'span') return isPositiveInteger(value);
  if (key === 'weight') return isUsableWeight(value);
  if (!isDimension(value)) return false;
  if (typeof value === 'number') return true;
  const property = key.replace(
    /[A-Z]/g,
    (character) => '-' + character.toLowerCase(),
  );
  return typeof globalThis.CSS?.supports === 'function'
    ? globalThis.CSS.supports(property, value)
    : literalLength.test(value.trim()) ||
        sizingKeyword.test(value.trim()) ||
        sizingFunction.test(value.trim());
}

function applySizingOverride(
  item: Record<string, unknown>,
  override: Record<string, unknown>,
  direction: LayoutDirection,
) {
  const valid = sizingKeys.filter(
    (key) => Object.hasOwn(override, key) && validSizing(key, override[key]),
  );
  if (!valid.length) return item;
  const next = { ...item };
  const modes =
    direction === 'row' ? ['width', 'span', 'weight'] : ['height', 'weight'];
  if (valid.some((key) => modes.includes(key)))
    for (const key of modes) delete next[key];
  for (const key of valid) next[key] = override[key];
  return next;
}

/** Apply a runtime Slot's sizing without discarding inherited constraints or breakpoint names. */
export function mergeSlotLayoutSizing(
  original: unknown,
  override: Record<string, unknown>,
  direction: LayoutDirection,
) {
  const base = record(original) ? original : {};
  const layout = applySizingOverride(base, override, direction);
  if (!record(override.responsive)) return layout;
  const responsive = { ...(record(base.responsive) ? base.responsive : {}) };
  for (const [name, entry] of Object.entries(override.responsive)) {
    if (!record(entry)) continue;
    const inherited = Object.hasOwn(responsive, name)
      ? responsive[name]
      : undefined;
    Object.defineProperty(responsive, name, {
      value: applySizingOverride(
        record(inherited) ? inherited : {},
        entry,
        direction,
      ),
      enumerable: true,
      configurable: true,
      writable: true,
    });
  }
  return { ...layout, responsive };
}

/** Obtain a presentation-only sizing view. Dispatch the original element. */
export function responsiveLayoutItem<Element extends LayoutElement>(
  element: Element,
  active: readonly LayoutBreakpoint[],
): Element {
  const item = itemOptionsOf(element);
  const overrides = item?.responsive;
  if (!item || !record(overrides)) return element;
  let resolved: Record<string, unknown> = item as Record<string, unknown>;
  for (const [name] of active) {
    if (!Object.hasOwn(overrides, name)) continue;
    const entry = overrides[name];
    if (record(entry)) resolved = applySizingOverride(resolved, entry, 'row');
  }
  return resolved !== item
    ? { ...element, options: { ...element.options, layout: resolved } }
    : element;
}
