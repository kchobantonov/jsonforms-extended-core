import { usesResourceDependency } from '../resources/overlayPolicy.js';
import { isPlainRecord } from './dataShape.js';
import { dynamicDescriptorKey } from './descriptorRoots.js';
import { projectDynamicEnvironment } from './environment.js';
import { evaluateDynamicLeaf } from './evaluateLeaf.js';
import { applyDynamicOverlay } from './overlayRule.js';
import type {
  DynamicUiEnvironment,
  DynamicUiResult,
  EvaluateDynamicExpression,
} from './types.js';

/** Resolve only the current element. Descendants retain their own descriptors. */
export function resolveDynamicUi<Element extends object>(
  authored: Element,
  input: DynamicUiEnvironment,
  evaluateExpression: EvaluateDynamicExpression,
): DynamicUiResult<Element> {
  const descriptor = (authored as Element & { $dynamic?: unknown }).$dynamic;
  if (descriptor === undefined) return { element: authored, failures: [] };
  const { $dynamic: _dynamic, ...base } = authored as Element & {
    $dynamic: unknown;
  };
  const failures: string[] = [];
  let roots: Record<string, unknown>;
  try {
    roots = projectDynamicEnvironment(descriptor, input);
  } catch {
    return {
      element: base as unknown as Element,
      failures: ['invalid environment'],
    };
  }
  const readLeaf = (value: unknown, urlTemplate?: boolean) =>
    evaluateDynamicLeaf(
      value,
      roots,
      !!input.trustedFunctions,
      evaluateExpression,
      urlTemplate,
    );
  const rules = Array.isArray(descriptor)
    ? descriptor
    : [{ overlay: descriptor }];
  let effective: Record<string, unknown> = base;
  const requiresControlScope = effective.type === 'Control';
  rules.forEach((rule, ruleIndex) => {
    if (!isPlainRecord(rule)) {
      failures.push(`rule ${ruleIndex}: invalid rule`);
      return;
    }
    const resourceCondition = usesResourceDependency(
      rule.when,
      input.resources !== undefined,
    );
    if (resourceCondition && !input.resourcePolicy) return;
    if ('when' in rule) {
      try {
        if (
          typeof rule.when !== 'boolean' &&
          typeof rule.when !== 'function' &&
          dynamicDescriptorKey(rule.when) !== 'expression'
        )
          throw Error('unsupported condition');
        const condition = readLeaf(rule.when);
        if (typeof condition !== 'boolean')
          throw Error('condition must be boolean');
        if (!condition) return;
      } catch {
        failures.push(`rule ${ruleIndex}: invalid condition`);
        return;
      }
    }
    if (!isPlainRecord(rule.overlay)) {
      failures.push(`rule ${ruleIndex}: invalid overlay`);
      return;
    }
    effective = applyDynamicOverlay(
      effective,
      rule.overlay,
      input,
      readLeaf,
      resourceCondition,
      requiresControlScope,
      ruleIndex,
      failures,
    );
  });
  return { element: effective as unknown as Element, failures };
}
