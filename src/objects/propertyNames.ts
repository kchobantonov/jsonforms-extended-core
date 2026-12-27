export interface PropertyNameObjectSchema {
  properties?: object;
  propertyNames?: object | boolean;
  additionalProperties?: unknown;
  patternProperties?: object;
}

export interface PropertyNameSchema {
  type: 'string';
  allOf?: object[];
}

/** Combine propertyNames with the patterns that can admit an undeclared property. */
export function additionalPropertyNameSchema(
  schema: PropertyNameObjectSchema,
  resolveReference: (reference: string) => object | boolean | undefined,
): PropertyNameSchema {
  const constraints: object[] = [];
  const { propertyNames } = schema;
  if (propertyNames === false) {
    constraints.push({ not: {} });
  } else if (propertyNames && typeof propertyNames === 'object') {
    const reference = (propertyNames as { $ref?: unknown }).$ref;
    const resolved =
      typeof reference === 'string'
        ? resolveReference(reference)
        : propertyNames;
    if (resolved === false) constraints.push({ not: {} });
    else if (resolved !== true) constraints.push(resolved ?? propertyNames);
  }
  if (schema.additionalProperties === false) {
    const patterns = Object.keys(schema.patternProperties ?? {});
    constraints.push(
      patterns.length
        ? { anyOf: patterns.map((pattern) => ({ pattern })) }
        : { not: {} },
    );
  }
  return constraints.length
    ? { type: 'string', allOf: constraints }
    : { type: 'string' };
}

export function propertyNameIsTaken(
  schema: PropertyNameObjectSchema,
  name: string,
  data: unknown,
  currentName: string | undefined,
  reserved: readonly string[],
): boolean {
  if (name === currentName) return false;
  return (
    Object.hasOwn(schema.properties ?? {}, name) ||
    reserved.includes(name) ||
    (data !== null &&
      typeof data === 'object' &&
      !Array.isArray(data) &&
      Object.hasOwn(data, name))
  );
}

/** Define a literal JSON member without invoking inherited setters. */
export function assignOwnProperty<T extends Record<string, unknown>>(
  target: T,
  name: string,
  value: unknown,
): T {
  Object.defineProperty(target, name, {
    value,
    writable: true,
    enumerable: true,
    configurable: true,
  });
  return target;
}
