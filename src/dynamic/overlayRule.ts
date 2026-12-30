import {
  allowsResourceTarget,
  preservesResourceDeclarations,
  usesResourceDependency,
} from '../resources/overlayPolicy.js';
import type { ResourceJson } from '../resources/types.js';
import { isForbiddenDynamicKey, isPlainRecord } from './dataShape.js';
import { dynamicDescriptorKey } from './descriptorRoots.js';
import {
  assertAcyclicOverlay,
  copyDynamicOverlayValue,
  evaluateDynamicArray,
} from './overlayData.js';
import type { DynamicUiEnvironment } from './types.js';

export function applyDynamicOverlay(
  target: Record<string, unknown>,
  overlay: Record<string, unknown>,
  input: DynamicUiEnvironment,
  readLeaf: (value: unknown, urlTemplate?: boolean) => unknown,
  resourceCondition: boolean,
  requiresControlScope: boolean,
  ruleIndex: number,
  failures: string[],
): Record<string, unknown> {
  const active = new WeakSet<object>();
  const inputType =
    typeof overlay.type === 'string' ? overlay.type : target.type;
  const hasResources = input.resources !== undefined;
  const trustedFunctions = !!input.trustedFunctions;
  const protectedTarget = (key: string, prefix: string[]) =>
    isForbiddenDynamicKey(key) ||
    key === '$resources' ||
    key === '$resourceActions' ||
    (!prefix.length && key === '$dynamic');

  function materializeValue(
    previous: unknown,
    resolved: unknown,
    path: string[],
    resolveArray: boolean,
    resourceSource: boolean,
  ) {
    const value =
      Array.isArray(resolved) && resolveArray
        ? evaluateDynamicArray(resolved, readLeaf, trustedFunctions)
        : copyDynamicOverlayValue(resolved);
    if (!preservesResourceDeclarations(path, previous, value))
      throw Error('protected resource declaration');
    if (resourceCondition || resourceSource) {
      const policy = input.resourcePolicy;
      if (
        !policy ||
        !allowsResourceTarget(
          path,
          value as ResourceJson,
          policy.rendererTargets,
          policy.hostTargets,
        )
      )
        throw Error('resource target denied');
    }
    return value;
  }

  function nestedMetadata(
    previous: unknown,
    source: unknown,
    path: string[],
    depth: number,
  ) {
    if (
      !preservesResourceDeclarations(path, previous, source) ||
      resourceCondition
    )
      throw Error('protected resource metadata');
    // Nested metadata belongs to a later UI-element dispatch.
    return copyDynamicOverlayValue(
      source,
      depth + 1,
      new WeakSet(),
      { remaining: 10_000 },
      trustedFunctions,
    );
  }

  function deferResourceValue(
    resourceSource: boolean,
    isDescriptor: boolean,
    source: unknown,
  ) {
    return (
      !input.resourcePolicy &&
      resourceSource &&
      (isDescriptor || Array.isArray(source))
    );
  }

  function resolveProperty(
    previous: unknown,
    source: unknown,
    path: string[],
    depth: number,
  ): unknown {
    if (path.at(-1) === '$dynamic')
      return nestedMetadata(previous, source, path, depth);
    const resourceSource = usesResourceDependency(source, hasResources);
    const isDescriptor =
      typeof source === 'function' || !!dynamicDescriptorKey(source);
    // Resource-derived leaves are resolved only after static renderer selection.
    if (deferResourceValue(resourceSource, isDescriptor, source))
      return previous;
    const urlTemplate =
      path.length === 1 &&
      ((inputType === 'Link' && path[0] === 'href') ||
        (inputType === 'ImageView' && path[0] === 'src'));
    const resolved = isDescriptor ? readLeaf(source, urlTemplate) : source;
    if (resolved === undefined) throw Error('missing target value');
    if (
      requiresControlScope &&
      path.length === 1 &&
      path[0] === 'scope' &&
      typeof resolved !== 'string'
    )
      throw Error('Control scope must be a string');
    if (isPlainRecord(resolved) && !isDescriptor) {
      // Authored objects are patches; descriptor results are complete values.
      assertAcyclicOverlay(resolved);
      return visit(
        isPlainRecord(previous) ? previous : {},
        resolved,
        path,
        depth + 1,
      );
    }
    return materializeValue(
      previous,
      resolved,
      path,
      !isDescriptor,
      resourceSource,
    );
  }

  function visit(
    target: Record<string, unknown>,
    overlay: Record<string, unknown>,
    prefix: string[],
    depth = 0,
  ): Record<string, unknown> {
    if (depth > 32) throw Error('overlay depth limit exceeded');
    if (active.has(overlay)) throw Error('cyclic overlay');
    active.add(overlay);
    let next = target;
    try {
      for (const key of Object.keys(overlay)) {
        const path = [...prefix, key];
        if (protectedTarget(key, prefix)) {
          failures.push(
            `rule ${ruleIndex}: unsupported target ${path.join('.')}`,
          );
          continue;
        }
        try {
          const property = Object.getOwnPropertyDescriptor(overlay, key);
          if (!property || !('value' in property))
            throw Error('overlay contains a getter');
          const value = resolveProperty(next[key], property.value, path, depth);
          if (!Object.is(next[key], value)) next = { ...next, [key]: value };
        } catch {
          failures.push(`rule ${ruleIndex}: invalid target ${path.join('.')}`);
        }
      }
      return next;
    } finally {
      active.delete(overlay);
    }
  }
  return visit(target, overlay, []);
}
