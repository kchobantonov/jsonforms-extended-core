import type { ResourceJson, ResourceParams } from './types.js';

/** Clone only JSON data, avoiding getters, custom prototypes and sparse arrays. */
export function resourceJson(
  value: unknown,
  depth = 0,
  budget = { remaining: 10_000 },
): ResourceJson {
  if (--budget.remaining < 0) throw Error('Resource JSON size limit');
  if (depth > 32) throw Error('Resource JSON depth limit');
  if (value === null || typeof value === 'boolean' || typeof value === 'string')
    return value;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value !== 'object' || value === null)
    throw Error('Invalid resource JSON');
  if (Array.isArray(value)) {
    if (value.length > 10_000) throw Error('Resource JSON array limit');
    return Object.freeze(
      Array.from({ length: value.length }, (_, index) =>
        resourceJson(readOwn(value, String(index)), depth + 1, budget),
      ),
    );
  }
  if (
    Object.getPrototypeOf(value) !== Object.prototype &&
    Object.getPrototypeOf(value) !== null
  )
    throw Error('Invalid resource object');
  const result: Record<string, ResourceJson> = Object.create(null);
  for (const key of Object.keys(value).sort())
    result[key] = resourceJson(readOwn(value, key), depth + 1, budget);
  return Object.freeze(result);
}

function readOwn(value: object, key: string): unknown {
  const property = Object.getOwnPropertyDescriptor(value, key);
  if (!property || !('value' in property))
    throw Error('Invalid resource property');
  return property.value;
}

export function resourceParams(value: unknown): ResourceParams {
  const json = resourceJson(value);
  if (json === null || typeof json !== 'object' || Array.isArray(json))
    throw Error('Invalid resource parameters');
  return json as ResourceParams;
}
