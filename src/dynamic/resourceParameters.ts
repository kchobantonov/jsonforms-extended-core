import { usesResourceDependency } from '../resources/overlayPolicy.js';
import type { ResourceJson, ResourceParams } from '../resources/types.js';
import { isForbiddenDynamicKey, isPlainRecord } from './dataShape.js';
import { referencedDynamicRoots } from './descriptorRoots.js';
import { projectDynamicEnvironment } from './environment.js';
import { evaluateDynamicLeaf } from './evaluateLeaf.js';
import { copyDynamicOverlayValue } from './overlayData.js';
import type {
  DynamicUiEnvironment,
  EvaluateDynamicExpression,
} from './types.js';

/** Parameters use ordinary permitted roots; resource feedback and trusted functions are forbidden. */
export function evaluateDynamicResourceParams(
  params: unknown,
  input: DynamicUiEnvironment,
  evaluateExpression: EvaluateDynamicExpression,
): ResourceParams {
  if (params === undefined) return {};
  if (!isPlainRecord(params) || usesResourceDependency(params, true))
    throw Error('invalid resource parameter dependency');
  if (input.event === undefined && referencedDynamicRoots(params).has('event'))
    throw Error('resource event is unavailable outside invocation');
  const roots = projectDynamicEnvironment(params, input);
  const result: Record<string, ResourceJson> = Object.create(null);
  for (const [key, descriptor] of Object.entries(
    Object.getOwnPropertyDescriptors(params),
  )) {
    if (!('value' in descriptor) || isForbiddenDynamicKey(key))
      throw Error('invalid resource parameter');
    const value = evaluateDynamicLeaf(
      descriptor.value,
      roots,
      false,
      evaluateExpression,
    );
    if (value !== undefined)
      result[key] = copyDynamicOverlayValue(value) as ResourceJson;
  }
  return result;
}
