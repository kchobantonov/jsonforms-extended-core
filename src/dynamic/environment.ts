import {
  isForbiddenDynamicKey,
  isPlainRecord,
  readDynamicArray,
} from './dataShape.js';
import {
  dynamicEnvironmentRoots,
  referencedDynamicRoots,
} from './descriptorRoots.js';
import type { DynamicUiEnvironment } from './types.js';

function safeSnapshot(
  value: unknown,
  depth = 0,
  seen = new WeakSet<object>(),
  budget = { remaining: 10_000 },
): unknown {
  if (--budget.remaining < 0) throw Error('environment size limit exceeded');
  if (depth > 32) throw Error('environment depth limit exceeded');
  if (
    value === undefined ||
    value === null ||
    ['string', 'boolean', 'number'].includes(typeof value)
  )
    return value;
  if (Array.isArray(value)) {
    if (seen.has(value)) throw Error('cyclic environment');
    seen.add(value);
    const result = readDynamicArray(value, (child) =>
      safeSnapshot(child, depth + 1, seen, budget),
    );
    seen.delete(value);
    return Object.freeze(result);
  }
  if (!isPlainRecord(value))
    throw Error('environment contains a non-data value');
  if (seen.has(value)) throw Error('cyclic environment');
  seen.add(value);
  const result: Record<string, unknown> = Object.create(null);
  for (const key of Object.keys(value)) {
    if (isForbiddenDynamicKey(key)) continue;
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !('value' in descriptor))
      throw Error('environment contains a getter');
    result[key] = safeSnapshot(descriptor.value, depth + 1, seen, budget);
  }
  seen.delete(value);
  return Object.freeze(result);
}

const validatedSnapshots = new WeakMap<
  object,
  { value: unknown; nodes: number }
>();
const permittedConfigSnapshots = new WeakMap<
  object,
  { value: unknown; nodes: number }
>();

/** A new immutable root is validated once, even when many occurrences read it. */
function validatedSnapshot(value: unknown): { value: unknown; nodes: number } {
  if (value !== null && typeof value === 'object') {
    const cached = validatedSnapshots.get(value);
    if (cached) return cached;
  }
  const budget = { remaining: 10_000 };
  const result = {
    value: safeSnapshot(value, 0, new WeakSet<object>(), budget),
    nodes: 10_000 - budget.remaining,
  };
  if (value !== null && typeof value === 'object')
    validatedSnapshots.set(value, result);
  return result;
}

function permittedConfigSnapshot(config: Readonly<Record<string, unknown>>): {
  value: unknown;
  nodes: number;
} {
  const cached = permittedConfigSnapshots.get(config);
  if (cached) return cached;
  const permitted: Record<string, unknown> = Object.create(null);
  for (const key of Object.keys(config)) {
    if (key === 'jsonformsExtended') continue;
    const property = Object.getOwnPropertyDescriptor(config, key);
    if (!property || !('value' in property))
      throw Error('configuration contains a getter');
    permitted[key] = property.value;
  }
  const result = validatedSnapshot(permitted);
  permittedConfigSnapshots.set(config, result);
  return result;
}

export function projectDynamicEnvironment(
  descriptor: unknown,
  input: DynamicUiEnvironment,
): Record<string, unknown> {
  const referenced = referencedDynamicRoots(descriptor);
  const roots: Record<string, unknown> = Object.create(null);
  let nodes = 1;
  for (const key of dynamicEnvironmentRoots) {
    if (!referenced.has(key)) continue;
    const value = input[key];
    if (value === undefined) continue;
    const snapshot =
      key === 'config'
        ? permittedConfigSnapshot(value as Readonly<Record<string, unknown>>)
        : validatedSnapshot(value);
    nodes += snapshot.nodes;
    if (nodes > 10_000) throw Error('environment size limit exceeded');
    roots[key] = snapshot.value;
  }
  return Object.freeze(roots);
}
