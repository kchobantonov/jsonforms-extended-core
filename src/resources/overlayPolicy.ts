import type { ResourceJson } from './types.js';

export interface ResourceTarget {
  readonly path: readonly string[];
  readonly validate: (value: ResourceJson) => boolean;
}

const declarations = new Set(['$resources', '$resourceActions']);
const reserved = new Set([
  ...declarations,
  '$dynamic',
  'type',
  'scope',
  'elements',
  'detail',
  'shell',
  'template',
  'templates',
  'action',
  'actions',
  'params',
  'rule',
  'name',
  'security',
  'readonly',
  'readOnly',
  'enabled',
  'restrict',
  'clearable',
  'format',
  'variant',
  'tester',
  'renderer',
  'renderers',
  'cells',
  'script',
]);

function plainRecord(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value))
    return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === null || prototype === Object.prototype;
}

/** Undefined means an ordinary object, rather than a recognized descriptor. */
function descriptorDependency(
  value: object,
  descriptors: PropertyDescriptorMap,
  uncertain: boolean,
): boolean | undefined {
  if (!plainRecord(value) || Object.keys(descriptors).length !== 1)
    return undefined;
  if (Object.hasOwn(descriptors, 'literal'))
    return uncertain && !('value' in descriptors.literal);
  for (const key of ['bind', 'expression', 'template']) {
    if (!Object.hasOwn(descriptors, key)) continue;
    const descriptor = descriptors[key];
    if (!('value' in descriptor) || typeof descriptor.value !== 'string')
      return uncertain;
    return /(?:^|[^\w])(resources|context)(?=$|[^\w])/.test(descriptor.value);
  }
  return undefined;
}

/** Literal envelopes carry data; even uncertain descriptor dependencies are tainted. */
export function usesResourceDependency(
  value: unknown,
  uncertain = false,
  active = new WeakSet<object>(),
): boolean {
  if (typeof value === 'function') return uncertain;
  if (!value || typeof value !== 'object') return false;
  if (active.has(value)) return uncertain;
  active.add(value);
  try {
    const descriptors = Object.getOwnPropertyDescriptors(value);
    const dependency = descriptorDependency(value, descriptors, uncertain);
    if (dependency !== undefined) return dependency;
    return Object.entries(descriptors).some(
      ([key, descriptor]) =>
        key !== '$dynamic' &&
        ('value' in descriptor
          ? usesResourceDependency(descriptor.value, uncertain, active)
          : uncertain),
    );
  } finally {
    active.delete(value);
  }
}

/** Protect declarations inside aggregate replacements, including nested array children. */
export function containsResourceDeclaration(
  value: unknown,
  seen = new WeakSet<object>(),
): boolean {
  if (!value || typeof value !== 'object' || seen.has(value)) return false;
  seen.add(value);
  return Object.entries(Object.getOwnPropertyDescriptors(value)).some(
    ([key, descriptor]) =>
      declarations.has(key) ||
      !('value' in descriptor) ||
      containsResourceDeclaration(descriptor.value, seen),
  );
}

export function preservesResourceDeclarations(
  path: readonly string[],
  previous: unknown,
  next: unknown,
): boolean {
  return (
    !path.some(
      (segment) =>
        declarations.has(segment) ||
        ['__proto__', 'prototype', 'constructor'].includes(segment),
    ) &&
    !containsResourceDeclaration(previous) &&
    !containsResourceDeclaration(next)
  );
}

/** Both the renderer and host must approve the exact data target and its JSON value. */
export function allowsResourceTarget(
  path: readonly string[],
  value: ResourceJson,
  rendererTargets: readonly ResourceTarget[],
  hostTargets: readonly ResourceTarget[],
): boolean {
  if (
    !path.length ||
    path.some(
      (segment) =>
        declarations.has(segment) ||
        ['__proto__', 'prototype', 'constructor'].includes(segment),
    ) ||
    reserved.has(path[0]) ||
    (path[0] === 'options' && reserved.has(path[1])) ||
    (path.length === 1 && path[0] === 'options')
  )
    return false;
  const matches = (target: ResourceTarget) =>
    target.path.length === path.length &&
    path.every((segment, index) => segment === target.path[index]);
  const renderer = rendererTargets.find(matches);
  const host = hostTargets.find(matches);
  if (!renderer || !host) return false;
  try {
    return renderer.validate(value) && host.validate(value);
  } catch {
    return false;
  }
}
