import { isForbiddenDynamicKey } from '../dynamic/dataShape.js';
import { resolveDynamicUi } from '../dynamic/resolveOverlay.js';
import type {
  DynamicUiEnvironment,
  DynamicUiResult,
  EvaluateDynamicExpression,
} from '../dynamic/types.js';
import { allowsResourceTarget } from './overlayPolicy.js';
import type { ResourceJson, ResourceTarget } from './types.js';

function valueAt(value: unknown, path: readonly string[]): unknown {
  for (const segment of path) {
    if (isForbiddenDynamicKey(segment) || !value || typeof value !== 'object')
      return undefined;
    const descriptor = Object.getOwnPropertyDescriptor(value, segment);
    if (!descriptor || !('value' in descriptor)) return undefined;
    value = descriptor.value;
  }
  return value;
}

function setTarget(
  value: Record<string, unknown>,
  path: readonly string[],
  next: unknown,
): Record<string, unknown> {
  const [key, ...rest] = path;
  if (rest.length === 0)
    return Object.is(value[key], next) ? value : { ...value, [key]: next };
  const previous = value[key];
  const child =
    previous && typeof previous === 'object' && !Array.isArray(previous)
      ? (previous as Record<string, unknown>)
      : {};
  const replacement = setTarget(child, rest, next);
  return replacement === previous ? value : { ...value, [key]: replacement };
}

/** Re-evaluate the authored ordered rules but apply only approved values to the
 * already selected renderer's effective presentation. Tester input stays static. */
export function resolveResourcePresentation<Element extends { type: string }>(
  authored: Element,
  selected: Element,
  input: DynamicUiEnvironment,
  rendererTargets: readonly ResourceTarget[],
  hostTargets: readonly ResourceTarget[],
  evaluateExpression: EvaluateDynamicExpression,
): DynamicUiResult<Element> {
  const resolved = resolveDynamicUi(
    authored,
    {
      ...input,
      resourcePolicy: { rendererTargets, hostTargets },
    },
    evaluateExpression,
  );
  let result = selected as unknown as Record<string, unknown>;
  for (const target of rendererTargets) {
    const value = valueAt(resolved.element, target.path);
    if (
      value === undefined ||
      !allowsResourceTarget(
        target.path,
        value as ResourceJson,
        rendererTargets,
        hostTargets,
      )
    )
      continue;
    result = setTarget(result, target.path, value);
  }
  return { element: result as unknown as Element, failures: resolved.failures };
}
