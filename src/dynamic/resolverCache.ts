import { createDynamicUiMemo, sameDynamicInputs } from './cache.js';
import {
  dynamicEnvironmentRoots,
  referencedDynamicRoots,
} from './descriptorRoots.js';
import type {
  DynamicUiCache,
  DynamicUiEnvironment,
  DynamicUiResult,
} from './types.js';

export interface DynamicUiResolverOptions<Element extends object> {
  equal: (left: unknown, right: unknown) => boolean;
  expressionsReady: () => boolean;
  resolve: (
    element: Element,
    input: DynamicUiEnvironment,
  ) => DynamicUiResult<Element>;
}

/** Cache one mounted occurrence by the immutable roots it actually reads. */
export function createDynamicUiResolver<Element extends object>(
  { equal, expressionsReady, resolve }: DynamicUiResolverOptions<Element>,
  shared?: DynamicUiCache<Element>,
) {
  const stabilize = createDynamicUiMemo<Element>(equal);
  let previousElement: Element | undefined;
  let previousInputs: readonly unknown[] = [];
  let previousResult: DynamicUiResult<Element> | undefined;
  return (
    element: Element,
    input: DynamicUiEnvironment,
  ): DynamicUiResult<Element> => {
    const descriptor = (element as Element & { $dynamic?: unknown }).$dynamic;
    const roots = referencedDynamicRoots(descriptor);
    const values: DynamicUiEnvironment = {
      data: undefined,
      path: '',
      trustedFunctions: input.trustedFunctions,
      resourcePolicy: input.resourcePolicy,
    };
    const inputs: unknown[] = [
      input.trustedFunctions,
      input.resourcePolicy,
      expressionsReady(),
    ];
    for (const key of dynamicEnvironmentRoots) {
      if (!roots.has(key)) continue;
      const value = input[key];
      Object.defineProperty(values, key, {
        value,
        enumerable: true,
        configurable: true,
      });
      inputs.push(value);
    }
    if (
      previousElement === element &&
      previousResult &&
      sameDynamicInputs(previousInputs, inputs)
    ) {
      return previousResult;
    }
    previousElement = element;
    previousInputs = inputs;
    previousResult = stabilize(
      shared
        ? shared(element, inputs, () => resolve(element, values))
        : resolve(element, values),
    );
    return previousResult;
  };
}
