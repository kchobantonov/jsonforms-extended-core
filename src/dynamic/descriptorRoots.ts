import { isPlainRecord } from './dataShape.js';

export const dynamicDescriptorKey = (value: unknown): string | undefined => {
  if (!isPlainRecord(value)) return undefined;
  const keys = Object.keys(value);
  return keys.length === 1 &&
    ['bind', 'expression', 'template', 'literal'].includes(keys[0])
    ? keys[0]
    : undefined;
};

export const dynamicEnvironmentRoots = Object.freeze([
  'data',
  'item',
  'value',
  'path',
  'locale',
  'external',
  'errors',
  'config',
  'resources',
  'event',
] as const);
const rootReference =
  /(?:^|[^\w])(data|item|value|path|locale|external|errors|config|resources|event)(?=$|[^\w])/g;
const descriptorRoots = new WeakMap<object, ReadonlySet<string>>();

function collectSourceRoots(value: object, key: string, used: Set<string>) {
  if (key === 'literal') return;
  const source = Object.getOwnPropertyDescriptor(value, key)?.value;
  if (typeof source !== 'string') return;
  for (const match of source.matchAll(rootReference)) used.add(match[1]);
}

/** Conservative root inventory: false positives cost work; false negatives would hide inputs. */
export function referencedDynamicRoots(
  descriptor: unknown,
): ReadonlySet<string> {
  if (descriptor === null || typeof descriptor !== 'object') return new Set();
  const cached = descriptorRoots.get(descriptor);
  if (cached) return cached;
  const used = new Set<string>();
  const seen = new WeakSet<object>();
  const visit = (value: unknown) => {
    if (typeof value === 'function') {
      dynamicEnvironmentRoots.forEach((root) => used.add(root));
      return;
    }
    if (value === null || typeof value !== 'object' || seen.has(value)) return;
    seen.add(value);
    if (!Array.isArray(value) && !isPlainRecord(value)) return;
    const key = dynamicDescriptorKey(value);
    if (key) {
      collectSourceRoots(value, key, used);
      return;
    }
    for (const [name, child] of Object.entries(
      Object.getOwnPropertyDescriptors(value),
    ))
      if ('value' in child && (name !== '$dynamic' || Array.isArray(value)))
        visit(child.value);
  };
  visit(descriptor);
  descriptorRoots.set(descriptor, used);
  return used;
}
