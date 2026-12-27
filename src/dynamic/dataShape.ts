export const isPlainRecord = (
  value: unknown,
): value is Record<string, unknown> =>
  value !== null &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  (Object.getPrototypeOf(value) === Object.prototype ||
    Object.getPrototypeOf(value) === null);

const forbidden = new Set(['__proto__', 'prototype', 'constructor']);

/** Read array data without invoking indexed accessors or accepting sparse entries. */
export function readDynamicArray<T>(
  value: readonly unknown[],
  read: (entry: unknown) => T,
): T[] {
  if (value.length > 10_000) throw Error('array size limit exceeded');
  return Array.from({ length: value.length }, (_, index) => {
    const property = Object.getOwnPropertyDescriptor(value, String(index));
    if (!property || !('value' in property))
      throw Error('array contains a getter or hole');
    return read(property.value);
  });
}

export function isForbiddenDynamicKey(key: string): boolean {
  return forbidden.has(key);
}
