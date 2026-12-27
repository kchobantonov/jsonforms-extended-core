import {
  isForbiddenDynamicKey,
  isPlainRecord,
  readDynamicArray,
} from './dataShape.js';
import { dynamicDescriptorKey } from './descriptorRoots.js';

/** Validate and copy a JSON value before it reaches an arbitrary extension renderer. */
function mapOverlayRecord(
  value: Record<string, unknown>,
  resolve: (entry: unknown, key: string) => unknown,
) {
  const result: Record<string, unknown> = {};
  for (const key of Object.keys(value)) {
    if (isForbiddenDynamicKey(key)) throw Error('forbidden overlay key');
    const property = Object.getOwnPropertyDescriptor(value, key);
    if (!property || !('value' in property))
      throw Error('overlay contains a getter');
    result[key] = resolve(property.value, key);
  }
  return result;
}

export function copyDynamicOverlayValue(
  value: unknown,
  depth = 0,
  seen = new WeakSet<object>(),
  budget = { remaining: 10_000 },
  trustedMetadata = false,
): unknown {
  if (trustedMetadata && typeof value === 'function') return value;
  if (--budget.remaining < 0) throw Error('overlay size limit exceeded');
  if (depth > 32) throw Error('overlay depth limit exceeded');
  if (value === null || typeof value === 'string' || typeof value === 'boolean')
    return value;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (!value || typeof value !== 'object')
    throw Error('overlay must resolve to JSON');
  if (seen.has(value)) throw Error('cyclic overlay');
  seen.add(value);
  if (Array.isArray(value)) {
    const result = readDynamicArray(value, (entry) =>
      copyDynamicOverlayValue(entry, depth + 1, seen, budget, trustedMetadata),
    );
    seen.delete(value);
    return result;
  }
  if (!isPlainRecord(value)) throw Error('overlay must resolve to plain data');
  const result = mapOverlayRecord(value, (entry) =>
    copyDynamicOverlayValue(entry, depth + 1, seen, budget, trustedMetadata),
  );
  seen.delete(value);
  return result;
}

export function assertAcyclicOverlay(
  value: unknown,
  depth = 0,
  active = new WeakSet<object>(),
): void {
  if (depth > 32) throw Error('overlay depth limit exceeded');
  if (value === null || typeof value !== 'object') return;
  if (active.has(value)) throw Error('cyclic overlay');
  active.add(value);
  for (const key of Object.keys(value)) {
    const property = Object.getOwnPropertyDescriptor(value, key);
    if (property && 'value' in property)
      assertAcyclicOverlay(property.value, depth + 1, active);
  }
  active.delete(value);
}

/** Resolve descriptors inside an array before replacing it as one unit. */
export function evaluateDynamicArray(
  value: unknown,
  readLeaf: (value: unknown) => unknown,
  trustedFunctions: boolean,
  depth = 0,
): unknown {
  if (depth > 32) throw Error('overlay depth limit exceeded');
  if (dynamicDescriptorKey(value) || typeof value === 'function')
    return copyDynamicOverlayValue(readLeaf(value));
  if (Array.isArray(value))
    return readDynamicArray(value, (entry) =>
      evaluateDynamicArray(entry, readLeaf, trustedFunctions, depth + 1),
    );
  if (isPlainRecord(value))
    return mapOverlayRecord(value, (entry, key) =>
      key === '$dynamic'
        ? copyDynamicOverlayValue(
            entry,
            depth + 1,
            new WeakSet(),
            { remaining: 10_000 },
            trustedFunctions,
          )
        : evaluateDynamicArray(entry, readLeaf, trustedFunctions, depth + 1),
    );
  return copyDynamicOverlayValue(value);
}
