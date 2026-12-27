import { isPlainRecord } from './dataShape.js';
import type { DynamicUiCache, DynamicUiResult } from './types.js';

type Equal = (left: unknown, right: unknown) => boolean;

function shareEquivalentValues(
  old: unknown,
  next: unknown,
  equal: Equal,
): unknown {
  if (Object.is(old, next) || equal(old, next)) return old;
  if (Array.isArray(old) && Array.isArray(next)) {
    return next.map((entry, index) =>
      shareEquivalentValues(old[index], entry, equal),
    );
  }
  if (isPlainRecord(old) && isPlainRecord(next)) {
    return Object.fromEntries(
      Object.entries(next).map(([key, value]) => [
        key,
        shareEquivalentValues(old[key], value, equal),
      ]),
    );
  }
  return next;
}

/** Stabilize equivalent resolutions for one mounted authored occurrence. */
export function createDynamicUiMemo<Element extends object>(equal: Equal) {
  let previous: Element | undefined;
  return (result: DynamicUiResult<Element>): DynamicUiResult<Element> => {
    if (previous && equal(previous, result.element)) {
      return { ...result, element: previous };
    }
    previous = shareEquivalentValues(
      previous,
      result.element,
      equal,
    ) as Element;
    return { ...result, element: previous };
  };
}

export const sameDynamicInputs = (
  left: readonly unknown[],
  right: readonly unknown[],
): boolean =>
  left.length === right.length &&
  left.every((value, index) => Object.is(value, right[index]));

/** Form-owned reuse across dispatch and parent consumers. */
export function createDynamicUiCache<
  Element extends object,
>(): DynamicUiCache<Element> {
  const entries = new WeakMap<
    Element,
    { inputs: readonly unknown[]; result: DynamicUiResult<Element> }
  >();
  return (element, inputs, evaluate) => {
    const cached = entries.get(element);
    if (cached && sameDynamicInputs(cached.inputs, inputs))
      return cached.result;
    const result = evaluate();
    entries.set(element, { inputs, result });
    return result;
  };
}
